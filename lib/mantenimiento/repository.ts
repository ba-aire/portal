import { queryAiredb } from "@/db/airedb";
import { escribir } from "@/lib/inventario/repository";
import type {
  Asiento,
  CerrarPedido,
  Mantenimiento,
  MantenimientoConAsientos,
  RegistrarPedido,
  RepuestosPedido,
} from "./models";

// El mantenimiento en airedb (data V34). Se lee de inventario.v_mantenimientos;
// se escribe solo por sus funciones SECURITY DEFINER, dentro de la misma
// transacción de escritura que el resto del inventario (escribir(): BEGIN READ
// WRITE y la zona de Buenos Aires, para que los mensajes de la base citen
// horas locales). Todo valor del request viaja como $n.

// Los numeric llegan como texto desde pg: los que se muestran como números van
// a float8. Los jsonb (patrones, repuestos, documentos) ya traen números.
const COLUMNAS = `
  m.mantenimiento_id::int AS mantenimiento_id, m.tipo, m.tipo_nombre,
  m.instrument_id, m.brand_name AS marca, m.model_name AS modelo,
  m.serial_number AS serie, m.clase,
  m.sitio_code, m.sitio_nombre, m.sitio_tipo, m.station_code,
  m.inicio, m.fin, m.abierto, m.anulado,
  m.descripcion, m.trabajo, m.realizado_por,
  m.proveedor_id, m.proveedor, m.remito,
  m.movimiento_salida_id::int AS movimiento_salida_id,
  m.movimiento_vuelta_id::int AS movimiento_vuelta_id,
  m.dias, m.equipos, m.cilindros, m.repuestos,
  m.repuestos_pendientes::float8 AS repuestos_pendientes,
  m.documentos,
  m.registrado_por, m.registrado_en, m.cerrado_por, m.cerrado_en,
  m.anulado_por, m.anulado_en, m.motivo_anulacion,
  m.reaperturas::int AS reaperturas`;

type Fecha = "inicio" | "fin" | "registrado_en" | "cerrado_en" | "anulado_en";
type Fila = Omit<Mantenimiento, Fecha> & Record<Fecha, Date | null>;

const iso = (d: Date | null) => d?.toISOString() ?? null;

function deFila(f: Fila): Mantenimiento {
  return {
    ...f,
    inicio: (f.inicio as Date).toISOString(),
    fin: iso(f.fin),
    registrado_en: (f.registrado_en as Date).toISOString(),
    cerrado_en: iso(f.cerrado_en),
    anulado_en: iso(f.anulado_en),
  };
}

export const LIMITE_MANTENIMIENTOS = 2000;

/**
 * Los mantenimientos, del más nuevo al más viejo; de un equipo, si se pide.
 * Los anulados también: el registro los muestra tachados.
 */
export async function listarMantenimientos(
  filtro: { instrument_id?: number } = {},
): Promise<Mantenimiento[]> {
  const filas = await queryAiredb<Fila>(
    `SELECT ${COLUMNAS}
     FROM inventario.v_mantenimientos m
     WHERE $1::int IS NULL OR m.instrument_id = $1
     ORDER BY m.inicio DESC, m.mantenimiento_id DESC
     LIMIT ${LIMITE_MANTENIMIENTOS}`,
    [filtro.instrument_id ?? null],
  );
  return filas.map(deFila);
}

/** Un mantenimiento con lo que le pasó (cierres, reaperturas, anulación). */
export async function leerMantenimiento(
  id: number,
): Promise<MantenimientoConAsientos | null> {
  const [fila] = await queryAiredb<Fila>(
    `SELECT ${COLUMNAS} FROM inventario.v_mantenimientos m
     WHERE m.mantenimiento_id = $1`,
    [id],
  );
  if (!fila) return null;
  const asientos = await queryAiredb<
    Omit<Asiento, "instante" | "registrado_en"> & {
      instante: Date | null;
      registrado_en: Date;
    }
  >(
    `SELECT asiento_id::int AS asiento_id, tipo, instante, trabajo,
            realizado_por, movimiento_id::int AS movimiento_id, motivo,
            registrado_por, registrado_en
     FROM inventario.mantenimiento_asiento
     WHERE mantenimiento_id = $1
     ORDER BY asiento_id`,
    [id],
  );
  return {
    ...deFila(fila),
    asientos: asientos.map((a) => ({
      ...a,
      instante: iso(a.instante),
      registrado_en: a.registrado_en.toISOString(),
    })),
  };
}

/** Lo que nombra a un mantenimiento, para el título de su ficha y de la pestaña. */
export async function leerNombreMantenimiento(
  id: number,
): Promise<{ tipo_nombre: string } | null> {
  const [fila] = await queryAiredb<{ tipo_nombre: string }>(
    "SELECT tipo_nombre FROM inventario.v_mantenimientos WHERE mantenimiento_id = $1",
    [id],
  );
  return fila ?? null;
}

// ---- Escritura ---------------------------------------------------------------------

const json = (v: unknown[]) => (v.length > 0 ? JSON.stringify(v) : null);
const arreglo = (v: number[]) => (v.length > 0 ? v : null);

export async function registrarMantenimiento(
  p: RegistrarPedido,
  usuario: string,
): Promise<number> {
  return escribir(async (consulta) => {
    const [fila] = await consulta<{ id: string }>(
      `SELECT inventario.registrar_mantenimiento(
         $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14) AS id`,
      [
        p.tipo,
        p.instrument_id ?? null,
        p.sitio ?? null,
        p.inicio ?? null,
        p.fin ?? null,
        p.descripcion,
        p.realizado_por,
        p.proveedor_id ?? null,
        p.remito,
        p.movimiento_id ?? null,
        arreglo(p.equipos),
        arreglo(p.cilindros),
        json(p.repuestos),
        usuario,
      ],
    );
    return Number(fila.id);
  });
}

export async function cerrarMantenimiento(
  id: number,
  p: CerrarPedido,
  usuario: string,
): Promise<number> {
  return escribir(async (consulta) => {
    const [fila] = await consulta<{ id: string }>(
      `SELECT inventario.cerrar_mantenimiento(
         $1, $2, $3, $4, NULL, $5, $6, $7, $8) AS id`,
      [
        id,
        p.fin,
        p.trabajo,
        p.realizado_por,
        arreglo(p.equipos),
        arreglo(p.cilindros),
        json(p.repuestos),
        usuario,
      ],
    );
    return Number(fila.id);
  });
}

export async function registrarRepuestos(
  id: number,
  p: RepuestosPedido,
  usuario: string,
): Promise<void> {
  await escribir((consulta) =>
    consulta("SELECT inventario.repuestos_mantenimiento($1, $2, $3, $4)", [
      id,
      p.instante,
      JSON.stringify(p.repuestos),
      usuario,
    ]),
  );
}

/** Reabrir o anular: los dos con motivo, y los dos devuelven el asiento. */
export async function conMotivo(
  accion: "reabrir" | "anular",
  id: number,
  motivo: string,
  usuario: string,
): Promise<number> {
  const funcion =
    accion === "reabrir"
      ? "inventario.reabrir_mantenimiento"
      : "inventario.anular_mantenimiento";
  return escribir(async (consulta) => {
    const [fila] = await consulta<{ id: string }>(
      `SELECT ${funcion}($1, $2, $3) AS id`,
      [id, motivo, usuario],
    );
    return Number(fila.id);
  });
}

export async function adjuntarDocumento(
  id: number,
  pdf: { nombre: string; contenido: Uint8Array },
  usuario: string,
): Promise<number> {
  return escribir(async (consulta) => {
    const [fila] = await consulta<{ id: string }>(
      "SELECT inventario.adjuntar_documento_mantenimiento($1, $2, $3, $4) AS id",
      [id, Buffer.from(pdf.contenido), pdf.nombre, usuario],
    );
    return Number(fila.id);
  });
}
