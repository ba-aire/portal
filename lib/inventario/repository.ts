import { queryAiredb, transaccionDeEscritura } from "@/db/airedb";
import type {
  AltaPedido,
  CatalogoInventario,
  Instrumento,
  ListarMovimientosFiltros,
  Movimiento,
  MovimientoPedido,
} from "./models";
import { LIMITE_LISTADO } from "./models";

// El schema `inventario` de airedb (V22 en ba-aire/data). El portal LEE las
// vistas y ESCRIBE solo llamando a sus funciones SECURITY DEFINER: no tiene
// INSERT sobre nada, y un trigger rechaza la escritura directa aunque lo
// tuviera. Quién registra lo pone la sesión; la procedencia `portal` la pone la
// base (sale del usuario de la conexión). Todo valor del request viaja como $n.

// ---- Instrumentos ----------------------------------------------------------------

// Todos los aparatos, instalados o no, con su lugar de hoy y su último
// movimiento vigente (el único que se anula: v_movimiento.anulable).
const INSTRUMENTOS = `
  SELECT v.instrument_id, v.brand_name AS marca, v.model_name AS modelo,
         v.serial_number AS serie, v.station_code, v.station_name, v.measurement,
         v.installed_on AS instalado_desde,
         v.cadencia_seg::float8 AS cadencia_seg,
         v.rango_operativo::float8 AS rango_operativo,
         u.movimiento_id::int AS ultimo_movimiento_id
  FROM inventario.v_instrumentos v
  LEFT JOIN inventario.v_movimiento u
    ON u.instrument_id = v.instrument_id AND u.anulable
  ORDER BY v.station_code NULLS LAST, v.measurement, v.brand_name, v.model_name,
           v.serial_number`;

type FilaInstrumento = Omit<Instrumento, "instalado_desde"> & {
  instalado_desde: Date | null;
};

export async function listarInstrumentos(): Promise<Instrumento[]> {
  const filas = await queryAiredb<FilaInstrumento>(INSTRUMENTOS);
  return filas.map((f) => ({
    ...f,
    instalado_desde: f.instalado_desde?.toISOString() ?? null,
  }));
}

// ---- Movimientos -------------------------------------------------------------------

// El log, del más nuevo al más viejo. Una anulación se lista como su propia
// fila (es un movimiento más), y la anulada lleva `anulado`.
const MOVIMIENTOS = `
  SELECT m.movimiento_id::int AS movimiento_id, m.tipo, m.instrument_id,
         m.brand_name AS marca, m.model_name AS modelo, m.serial_number AS serie,
         m.instante,
         m.origen_station_code, m.origen_measurement,
         m.destino_station_code, m.destino_measurement,
         m.cadencia_seg::float8 AS cadencia_seg,
         m.rango_operativo::float8 AS rango_operativo,
         m.anula_a::int AS anula_a,
         m.motivo, m.registrado_por, m.registrado_en, m.procedencia,
         m.anulado, m.anulable
  FROM inventario.v_movimiento m
  WHERE ($1::int IS NULL OR m.instrument_id = $1)
    AND ($2::text IS NULL OR $2 IN (m.origen_station_code, m.destino_station_code))
  ORDER BY m.movimiento_id DESC
  LIMIT ${LIMITE_LISTADO}`;

type FilaMovimiento = {
  movimiento_id: number;
  tipo: Movimiento["tipo"];
  instrument_id: number;
  marca: string | null;
  modelo: string | null;
  serie: string | null;
  instante: Date | null;
  origen_station_code: string | null;
  origen_measurement: string | null;
  destino_station_code: string | null;
  destino_measurement: string | null;
  cadencia_seg: number | null;
  rango_operativo: number | null;
  anula_a: number | null;
  motivo: string;
  registrado_por: string;
  registrado_en: Date;
  procedencia: Movimiento["procedencia"];
  anulado: boolean;
  anulable: boolean;
};

const lugar = (station_code: string | null, measurement: string | null) =>
  station_code && measurement ? { station_code, measurement } : null;

export async function listarMovimientos(
  f: ListarMovimientosFiltros,
): Promise<Movimiento[]> {
  const filas = await queryAiredb<FilaMovimiento>(MOVIMIENTOS, [
    f.instrument_id ?? null,
    f.station_code ?? null,
  ]);
  return filas.map((m) => ({
    movimiento_id: m.movimiento_id,
    tipo: m.tipo,
    instrument_id: m.instrument_id,
    marca: m.marca,
    modelo: m.modelo,
    serie: m.serie,
    instante: m.instante?.toISOString() ?? null,
    origen: lugar(m.origen_station_code, m.origen_measurement),
    destino: lugar(m.destino_station_code, m.destino_measurement),
    cadencia_seg: m.cadencia_seg,
    rango_operativo: m.rango_operativo,
    anula_a: m.anula_a,
    motivo: m.motivo,
    registrado_por: m.registrado_por,
    registrado_en: m.registrado_en.toISOString(),
    procedencia: m.procedencia,
    anulado: m.anulado,
    anulable: m.anulable,
  }));
}

// ---- Catálogo ------------------------------------------------------------------------
// Estaciones, equipos y modelos salen de dim, no de una lista en el código: un
// modelo nuevo entra al catálogo en data (R__dim_seed_models.sql) y el
// formulario lo ofrece sin tocar el portal.

export async function fetchCatalogoInventario(): Promise<CatalogoInventario> {
  const [estaciones, measurements, modelos] = await Promise.all([
    queryAiredb<CatalogoInventario["estaciones"][number]>(
      "SELECT station_code, station_name FROM dim.stations ORDER BY station_name",
    ),
    queryAiredb<{ measurement: string }>(
      "SELECT DISTINCT measurement FROM dim.parameters ORDER BY measurement",
    ),
    queryAiredb<CatalogoInventario["modelos"][number]>(
      `SELECT brand_name AS marca, model_name AS modelo
       FROM dim.models ORDER BY brand_name, model_name`,
    ),
  ]);
  return {
    estaciones,
    measurements: measurements.map((m) => m.measurement),
    modelos,
  };
}

// ---- Escritura ---------------------------------------------------------------------------

type Consulta = <F>(text: string, params?: unknown[]) => Promise<F[]>;

/**
 * Una transacción de escritura con la zona de Buenos Aires: los mensajes de
 * error de las funciones citan instantes ("tiene un movimiento posterior (...
 * del 2026-10-01 15:00:00-03)"), y el usuario los lee en hora local, no en UTC.
 * Los valores que se escriben no cambian: son timestamptz.
 */
function escribir<T>(fn: (consulta: Consulta) => Promise<T>): Promise<T> {
  return transaccionDeEscritura(async (consulta) => {
    await consulta("SET LOCAL TimeZone = 'America/Argentina/Buenos_Aires'");
    return fn(consulta);
  });
}

/**
 * Da de alta un aparato y, si el pedido lo trae, lo instala en el mismo
 * instante. Las dos llamadas van en UNA transacción: si la instalación falla
 * (la cabina está ocupada), tampoco queda el alta.
 */
export async function darDeAlta(
  pedido: AltaPedido,
  usuario: string,
): Promise<number> {
  return escribir(async (consulta) => {
    const [fila] = await consulta<{ instrument_id: number }>(
      "SELECT inventario.alta_instrumento($1, $2, $3, $4, $5, $6, $7, $8) AS instrument_id",
      [
        pedido.marca,
        pedido.modelo,
        pedido.serie,
        pedido.cadencia_seg ?? null,
        pedido.rango_operativo ?? null,
        pedido.instante,
        pedido.motivo,
        usuario,
      ],
    );
    if (pedido.instalar_en) {
      await consulta("SELECT inventario.instalar($1, $2, $3, $4, $5, $6)", [
        fila.instrument_id,
        pedido.instalar_en.station_code,
        pedido.instalar_en.measurement,
        pedido.instante,
        pedido.motivo,
        usuario,
      ]);
    }
    return fila.instrument_id;
  });
}

/** Instala, muda o retira un aparato. Devuelve el id del movimiento. */
export async function registrarMovimiento(
  pedido: MovimientoPedido,
  usuario: string,
): Promise<number> {
  return escribir(async (consulta) => {
    const [fila] = await consulta<{ movimiento_id: string }>(
      ...llamada(pedido, usuario),
    );
    // bigint llega como string desde pg.
    return Number(fila.movimiento_id);
  });
}

function llamada(
  pedido: MovimientoPedido,
  usuario: string,
): [string, unknown[]] {
  switch (pedido.tipo) {
    case "instalacion":
      return [
        "SELECT inventario.instalar($1, $2, $3, $4, $5, $6) AS movimiento_id",
        [
          pedido.instrument_id,
          pedido.destino.station_code,
          pedido.destino.measurement,
          pedido.instante,
          pedido.motivo,
          usuario,
        ],
      ];
    case "mudanza":
      return [
        "SELECT inventario.mudar($1, $2, $3, $4, $5, $6) AS movimiento_id",
        [
          pedido.instrument_id,
          pedido.destino.station_code,
          pedido.destino.measurement,
          pedido.instante,
          pedido.motivo,
          usuario,
        ],
      ];
    case "retiro":
      return [
        "SELECT inventario.retirar($1, $2, $3, $4) AS movimiento_id",
        [pedido.instrument_id, pedido.instante, pedido.motivo, usuario],
      ];
  }
}

/** Anula un movimiento: tiene que ser el último vigente de su aparato. */
export async function anularMovimiento(
  movimientoId: number,
  motivo: string,
  usuario: string,
): Promise<number> {
  return escribir(async (consulta) => {
    const [fila] = await consulta<{ movimiento_id: string }>(
      "SELECT inventario.anular($1, $2, $3) AS movimiento_id",
      [movimientoId, motivo, usuario],
    );
    return Number(fila.movimiento_id);
  });
}
