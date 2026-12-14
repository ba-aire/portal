import { queryAiredb } from "@/db/airedb";
import { escribir } from "../repository";
import type { NombreRepuesto } from "../titulos";
import type {
  MovimientoStock,
  MovimientoStockPedido,
  Repuesto,
  RepuestoPedido,
} from "./models";

// Los repuestos en airedb (data V31). Se leen las vistas y se escribe solo por
// las funciones SECURITY DEFINER. Todo valor del request viaja como $n.

// ---- Lectura ---------------------------------------------------------------------

// El catálogo con el stock de cada repuesto por sitio, cabinas primero.
const REPUESTOS = `
  SELECT r.repuesto_id, r.marca, r.numero_parte, r.descripcion, r.unidad,
         r.modelos, r.model_ids, r.cantidad_total::float8 AS cantidad_total,
         coalesce((
           SELECT json_agg(json_build_object(
                    'sitio_code', s.sitio_code,
                    'sitio_nombre', s.sitio_nombre,
                    'sitio_tipo', s.sitio_tipo,
                    'cantidad', s.cantidad::float8,
                    'ultimo_movimiento', s.ultimo_movimiento)
                  ORDER BY t.sort_order, s.sitio_nombre)
           FROM inventario.v_stock s
           JOIN dim.site_types t ON t.site_type = s.sitio_tipo
           WHERE s.repuesto_id = r.repuesto_id), '[]') AS stock
  FROM inventario.v_repuestos r
  ORDER BY lower(r.marca), lower(r.numero_parte)`;

export async function listarRepuestos(): Promise<Repuesto[]> {
  const filas = await queryAiredb<Repuesto>(REPUESTOS);
  // json_build_object deja el timestamptz con el offset de la sesión: a ISO.
  return filas.map((f) => ({
    ...f,
    stock: f.stock.map((s) => ({
      ...s,
      ultimo_movimiento: new Date(s.ultimo_movimiento).toISOString(),
    })),
  }));
}

/** Lo que nombra a un repuesto, para el título de su ficha y de la pestaña. */
export async function leerNombreRepuesto(
  id: number,
): Promise<NombreRepuesto | null> {
  const [fila] = await queryAiredb<NombreRepuesto>(
    `SELECT marca, numero_parte FROM inventario.v_repuestos
     WHERE repuesto_id = $1`,
    [id],
  );
  return fila ?? null;
}

// El libro de un repuesto, del más nuevo al más viejo.
const MOVIMIENTOS = `
  SELECT m.movimiento_id::int AS movimiento_id, m.tipo, m.repuesto_id,
         m.cantidad::float8 AS cantidad, m.instante,
         m.origen_sitio_code, m.origen_sitio_nombre,
         m.destino_sitio_code, m.destino_sitio_nombre,
         m.proveedor, m.anula_a::int AS anula_a,
         m.motivo, m.registrado_por, m.registrado_en, m.procedencia,
         m.anulado, m.anulable,
         m.mantenimiento_id::int AS mantenimiento_id
  FROM inventario.v_stock_movimiento m
  WHERE m.repuesto_id = $1
  ORDER BY m.movimiento_id DESC
  LIMIT 500`;

type FilaMovimiento = Omit<MovimientoStock, "instante" | "registrado_en"> & {
  instante: Date | null;
  registrado_en: Date;
};

export async function listarMovimientosStock(
  repuestoId: number,
): Promise<MovimientoStock[]> {
  const filas = await queryAiredb<FilaMovimiento>(MOVIMIENTOS, [repuestoId]);
  return filas.map((m) => ({
    ...m,
    instante: m.instante?.toISOString() ?? null,
    registrado_en: m.registrado_en.toISOString(),
  }));
}

// ---- Escritura -------------------------------------------------------------------

/** Agrega un repuesto al catálogo. Devuelve su id. */
export async function altaRepuesto(
  pedido: RepuestoPedido,
  usuario: string,
): Promise<number> {
  return escribir(async (consulta) => {
    const [fila] = await consulta<{ repuesto_id: number }>(
      "SELECT inventario.alta_repuesto($1, $2, $3, $4, $5, $6) AS repuesto_id",
      [
        pedido.marca,
        pedido.numero_parte,
        pedido.descripcion,
        pedido.unidad,
        pedido.model_ids,
        usuario,
      ],
    );
    return fila.repuesto_id;
  });
}

/** Corrige los datos de un repuesto del catálogo (no su stock). */
export async function editarRepuesto(
  id: number,
  pedido: RepuestoPedido,
  usuario: string,
): Promise<void> {
  await escribir((consulta) =>
    consulta("SELECT inventario.editar_repuesto($1, $2, $3, $4, $5, $6, $7)", [
      id,
      pedido.marca,
      pedido.numero_parte,
      pedido.descripcion,
      pedido.unidad,
      pedido.model_ids,
      usuario,
    ]),
  );
}

/** Registra un ingreso, un traslado o un ajuste. Devuelve el movimiento_id. */
export async function registrarMovimientoStock(
  pedido: MovimientoStockPedido,
  usuario: string,
): Promise<number> {
  const [sql, params] = llamada(pedido, usuario);
  return escribir(async (consulta) => {
    const [fila] = await consulta<{ movimiento_id: string }>(sql, params);
    // bigint llega como string desde pg.
    return Number(fila.movimiento_id);
  });
}

function llamada(
  pedido: MovimientoStockPedido,
  usuario: string,
): [string, unknown[]] {
  switch (pedido.tipo) {
    case "ingreso":
      return [
        "SELECT inventario.ingresar_repuesto($1, $2, $3, $4, $5, $6, $7) AS movimiento_id",
        [
          pedido.repuesto_id,
          pedido.sitio,
          pedido.cantidad,
          pedido.proveedor_id ?? null,
          pedido.instante,
          pedido.motivo,
          usuario,
        ],
      ];
    case "traslado":
      return [
        "SELECT inventario.trasladar_repuesto($1, $2, $3, $4, $5, $6, $7) AS movimiento_id",
        [
          pedido.repuesto_id,
          pedido.origen,
          pedido.destino,
          pedido.cantidad,
          pedido.instante,
          pedido.motivo,
          usuario,
        ],
      ];
    case "ajuste":
      return [
        "SELECT inventario.ajustar_repuesto($1, $2, $3, $4, $5, $6) AS movimiento_id",
        [
          pedido.repuesto_id,
          pedido.sitio,
          pedido.contado,
          pedido.instante,
          pedido.motivo,
          usuario,
        ],
      ];
  }
}

/** Anula un movimiento del libro. Devuelve el id de la anulación. */
export async function anularMovimientoStock(
  movimientoId: number,
  motivo: string,
  usuario: string,
): Promise<number> {
  return escribir(async (consulta) => {
    const [fila] = await consulta<{ movimiento_id: string }>(
      "SELECT inventario.anular_stock($1, $2, $3) AS movimiento_id",
      [movimientoId, motivo, usuario],
    );
    return Number(fila.movimiento_id);
  });
}
