import { queryAiredb } from "@/db/airedb";
import { type Consulta, escribir } from "../repository";
import type { NombreCilindro } from "../titulos";
import type {
  AltaCilindroPedido,
  ArchivoPdf,
  Cilindro,
  EdicionCilindroPedido,
  MovimientoCilindro,
  MovimientoCilindroPedido,
} from "./models";

// Los cilindros de gas patrón en airedb (data V30). Se leen las vistas y se
// escribe solo llamando a las funciones SECURITY DEFINER, como los equipos
// (lib/inventario/repository.ts). Todo valor del request viaja como $n.

// ---- Lectura ---------------------------------------------------------------------

// Todos, también los de baja (la pantalla los oculta por defecto). Primero los
// de las cabinas, por cabina y gas, y los conectados antes que el resto.
const CILINDROS = `
  SELECT c.cilindro_id, c.numero_cilindro, c.parameter_code, c.gas,
         c.concentracion::float8 AS concentracion, c.unidad,
         c.certificado, c.certificado_el::text AS certificado_el,
         c.vence_el::text AS vence_el,
         c.proveedor_id, c.proveedor, c.dias_para_vencer, c.vencido,
         c.sitio_code, c.sitio_nombre, c.sitio_tipo, c.ubicado_desde,
         c.en_uso, c.en_uso_desde, c.de_baja, c.de_baja_desde, c.alta_el,
         c.certificado_documento_id::int AS certificado_documento_id,
         c.certificado_archivo,
         c.incertidumbre::float8 AS incertidumbre,
         c.nox_concentracion::float8 AS nox_concentracion,
         c.nox_incertidumbre::float8 AS nox_incertidumbre,
         c.valvula_cga,
         c.presion_llenado_psig::float8 AS presion_llenado_psig,
         c.presion_minima_psig::float8 AS presion_minima_psig,
         c.volumen_ft3::float8 AS volumen_ft3,
         c.numero_parte, c.fabricante
  FROM inventario.v_cilindros c
  LEFT JOIN dim.site_types t ON t.site_type = c.sitio_tipo
  ORDER BY c.de_baja, t.sort_order NULLS LAST, c.sitio_nombre,
           c.parameter_code, c.en_uso DESC, c.vence_el DESC, c.numero_cilindro`;

type Fecha = "ubicado_desde" | "en_uso_desde" | "de_baja_desde" | "alta_el";
type FilaCilindro = Omit<Cilindro, Fecha> & Record<Fecha, Date | null>;

const iso = (d: Date | null) => d?.toISOString() ?? null;

export async function listarCilindros(): Promise<Cilindro[]> {
  const filas = await queryAiredb<FilaCilindro>(CILINDROS);
  return filas.map((f) => ({
    ...f,
    ubicado_desde: iso(f.ubicado_desde),
    en_uso_desde: iso(f.en_uso_desde),
    de_baja_desde: iso(f.de_baja_desde),
    alta_el: iso(f.alta_el),
  }));
}

/** Lo que nombra a un cilindro, para el título de su ficha y de la pestaña. */
export async function leerNombreCilindro(
  id: number,
): Promise<NombreCilindro | null> {
  const [fila] = await queryAiredb<NombreCilindro>(
    `SELECT numero_cilindro, gas FROM inventario.v_cilindros
     WHERE cilindro_id = $1`,
    [id],
  );
  return fila ?? null;
}

// El log de un cilindro, del más nuevo al más viejo. A una conexión se le suma
// el cilindro que desconectó, y a esa desconexión, el que lo reemplazó: así la
// historia de cada uno cuenta el recambio.
const MOVIMIENTOS = `
  SELECT m.movimiento_id::int AS movimiento_id, m.tipo, m.cilindro_id,
         m.numero_cilindro, m.instante,
         m.origen_sitio_code, m.origen_sitio_nombre,
         m.destino_sitio_code, m.destino_sitio_nombre,
         coalesce(m.desconecta, false) AS desconecta,
         nr.numero_cilindro AS reemplazado_por,
         rz.numero_cilindro AS reemplaza_a,
         m.anula_a::int AS anula_a,
         m.motivo, m.registrado_por, m.registrado_en, m.procedencia,
         m.anulado, m.anulable, m.cambios
  FROM inventario.v_cilindro_movimiento m
  LEFT JOIN inventario.v_datos_cilindro nr ON nr.cilindro_id = m.reemplazado_por
  LEFT JOIN LATERAL (
    SELECT a.numero_cilindro
    FROM inventario.cilindro_movimiento d
    JOIN inventario.v_datos_cilindro a ON a.cilindro_id = d.cilindro_id
    WHERE d.provocada_por = m.movimiento_id
    LIMIT 1
  ) rz ON m.tipo = 'conexion'
  WHERE m.cilindro_id = $1
  ORDER BY m.movimiento_id DESC
  LIMIT 500`;

type FilaMovimiento = Omit<MovimientoCilindro, "instante" | "registrado_en"> & {
  instante: Date | null;
  registrado_en: Date;
};

export async function listarMovimientosCilindro(
  cilindroId: number,
): Promise<MovimientoCilindro[]> {
  const filas = await queryAiredb<FilaMovimiento>(MOVIMIENTOS, [cilindroId]);
  return filas.map((m) => ({
    ...m,
    instante: iso(m.instante),
    registrado_en: m.registrado_en.toISOString(),
  }));
}

/** El PDF de un documento (inventario.documentos), o null si no existe. */
export async function leerDocumento(
  documentoId: number,
): Promise<{ nombre: string; contenido: Buffer } | null> {
  const [fila] = await queryAiredb<{ nombre: string; contenido: Buffer }>(
    `SELECT nombre_archivo AS nombre, contenido
     FROM inventario.documentos WHERE documento_id = $1`,
    [documentoId],
  );
  return fila ?? null;
}

// ---- Escritura -------------------------------------------------------------------

function adjuntar(
  consulta: Consulta,
  cilindroId: number,
  pdf: ArchivoPdf,
  motivo: string,
  usuario: string,
) {
  return consulta(
    "SELECT inventario.adjuntar_certificado_cilindro($1, $2, $3, $4, $5)",
    [cilindroId, Buffer.from(pdf.contenido), pdf.nombre, motivo, usuario],
  );
}

/**
 * Da de alta un cilindro en un sitio y, si viene, le adjunta el PDF del
 * certificado: todo en una transacción. Devuelve su cilindro_id.
 */
export async function altaCilindro(
  pedido: AltaCilindroPedido,
  usuario: string,
): Promise<number> {
  return escribir(async (consulta) => {
    const [fila] = await consulta<{ cilindro_id: number }>(
      `SELECT inventario.alta_cilindro($1, $2, $3, $4, $5, $6, $7, $8, $9, $10,
                                       $11, $12, $13, $14, $15, $16, $17, $18,
                                       $19, $20, $21)
         AS cilindro_id`,
      [
        pedido.numero_cilindro,
        pedido.gas,
        pedido.concentracion,
        pedido.unidad,
        pedido.incertidumbre,
        pedido.nox_concentracion ?? null,
        pedido.nox_incertidumbre ?? null,
        pedido.certificado,
        pedido.certificado_el,
        pedido.vence_el,
        pedido.proveedor_id ?? null,
        pedido.fabricante || null,
        pedido.valvula_cga,
        pedido.presion_llenado_psig ?? null,
        pedido.presion_minima_psig ?? null,
        pedido.volumen_ft3 ?? null,
        pedido.numero_parte || null,
        pedido.sitio,
        pedido.instante,
        pedido.motivo,
        usuario,
      ],
    );
    if (pedido.pdf) {
      await adjuntar(
        consulta,
        fila.cilindro_id,
        pedido.pdf,
        pedido.motivo,
        usuario,
      );
    }
    return fila.cilindro_id;
  });
}

/**
 * Corrige los datos de un cilindro (data V33): todos como quedan, salvo el gas.
 * Queda en su historia como una edición. Devuelve el movimiento_id.
 */
export async function editarCilindro(
  cilindroId: number,
  pedido: EdicionCilindroPedido,
  usuario: string,
): Promise<number> {
  return escribir(async (consulta) => {
    const [fila] = await consulta<{ movimiento_id: string }>(
      `SELECT inventario.editar_cilindro($1, $2, $3, $4, $5, $6, $7, $8, $9, $10,
                                         $11, $12, $13, $14, $15, $16, $17, $18, $19)
         AS movimiento_id`,
      [
        cilindroId,
        pedido.numero_cilindro,
        pedido.concentracion,
        pedido.unidad,
        pedido.incertidumbre,
        pedido.nox_concentracion ?? null,
        pedido.nox_incertidumbre ?? null,
        pedido.certificado,
        pedido.certificado_el,
        pedido.vence_el,
        pedido.proveedor_id ?? null,
        pedido.fabricante || null,
        pedido.valvula_cga,
        pedido.presion_llenado_psig ?? null,
        pedido.presion_minima_psig ?? null,
        pedido.volumen_ft3 ?? null,
        pedido.numero_parte || null,
        pedido.motivo,
        usuario,
      ],
    );
    return Number(fila.movimiento_id);
  });
}

/** Traslada, conecta, desconecta o da de baja un cilindro. Devuelve el movimiento_id. */
export async function registrarMovimientoCilindro(
  pedido: MovimientoCilindroPedido,
  usuario: string,
): Promise<number> {
  const [sql, params]: [string, unknown[]] =
    pedido.tipo === "traslado"
      ? [
          "SELECT inventario.trasladar_cilindro($1, $2, $3, $4, $5) AS movimiento_id",
          [
            pedido.cilindro_id,
            pedido.sitio,
            pedido.instante,
            pedido.motivo,
            usuario,
          ],
        ]
      : [
          `SELECT inventario.${FUNCION[pedido.tipo]}($1, $2, $3, $4) AS movimiento_id`,
          [pedido.cilindro_id, pedido.instante, pedido.motivo, usuario],
        ];
  return escribir(async (consulta) => {
    const [fila] = await consulta<{ movimiento_id: string }>(sql, params);
    // bigint llega como string desde pg.
    return Number(fila.movimiento_id);
  });
}

// Nombres fijos, no del request: el tipo ya lo validó el esquema.
const FUNCION = {
  conexion: "conectar_cilindro",
  desconexion: "desconectar_cilindro",
  baja: "baja_cilindro",
} as const;

/** Anula el último movimiento de un cilindro. Devuelve el id de la anulación. */
export async function anularMovimientoCilindro(
  movimientoId: number,
  motivo: string,
  usuario: string,
): Promise<number> {
  return escribir(async (consulta) => {
    const [fila] = await consulta<{ movimiento_id: string }>(
      "SELECT inventario.anular_cilindro($1, $2, $3) AS movimiento_id",
      [movimientoId, motivo, usuario],
    );
    return Number(fila.movimiento_id);
  });
}

/** Adjunta un PDF nuevo como certificado de un cilindro. */
export async function adjuntarCertificado(
  cilindroId: number,
  pdf: ArchivoPdf,
  motivo: string,
  usuario: string,
): Promise<void> {
  await escribir((consulta) =>
    adjuntar(consulta, cilindroId, pdf, motivo, usuario),
  );
}
