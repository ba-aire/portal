import { queryAiredb, transaccionDeEscritura } from "@/db/airedb";
import type {
  AltaPedido,
  CatalogoInventario,
  HechoPedido,
  Instrumento,
  ListarMovimientosFiltros,
  Movimiento,
  MovimientoPedido,
  Puesto,
  Rol,
} from "./models";
import { LIMITE_LISTADO } from "./models";
import type { NombreEquipo } from "./titulos";

// El schema `inventario` de airedb (V22, V23 y V32 en ba-aire/data). El portal LEE las
// vistas y ESCRIBE solo llamando a sus funciones SECURITY DEFINER: no tiene
// INSERT sobre nada, y un trigger rechaza la escritura directa aunque lo
// tuviera. Quién registra lo pone la sesión; la procedencia `portal` la pone la
// base (sale del usuario de la conexión). Todo valor del request viaja como $n.

// ---- Instrumentos ----------------------------------------------------------------

// Todos los aparatos, con su sitio, su puesto (con su rol), el estado que la
// base deduce de los dos y, en mantenimiento, su proveedor (data V32), el límite de detección de su modelo
// (dim.models, data V20) y su último movimiento vigente (el único que se anula:
// v_movimiento.anulable). Los sitios salen en el orden de dim.site_types (las
// cabinas primero); los sin ubicar, al final.
const INSTRUMENTOS = `
  SELECT v.instrument_id, v.brand_name AS marca, v.model_name AS modelo,
         v.serial_number AS serie, v.clase, v.mide,
         v.station_code, v.station_name, v.measurement, v.rol,
         v.installed_on AS instalado_desde,
         v.sitio_code, v.sitio_nombre, v.sitio_tipo, v.ubicado_desde,
         v.estado, v.estado_desde, v.proveedor_id, v.proveedor,
         v.cadencia_seg::float8 AS cadencia_seg,
         v.rango_operativo::float8 AS rango_operativo,
         md.limite_deteccion::float8 AS limite_deteccion,
         md.limite_deteccion_unidad, md.limite_deteccion_fuente,
         COALESCE(pu.unidad, md.limite_deteccion_unidad) AS rango_unidad,
         u.movimiento_id::int AS ultimo_movimiento_id,
         uv.movimiento_id::int AS movimiento_vigente_id,
         v.montado_en_id, v.montado_en, v.bomba_id, v.bomba,
         v.mantenimiento_abierto_id::int AS mantenimiento_abierto_id
  FROM inventario.v_instrumentos v
  JOIN dim.models md
    ON md.brand_name = v.brand_name AND md.model_name = v.model_name
  -- La unidad del rango: la de los parámetros que mide en su puesto, si es
  -- una sola (meteo tiene varias: sin unidad). Sin puesto, la del límite de
  -- detección, que está en la unidad del parámetro que mide el modelo.
  LEFT JOIN LATERAL (
    SELECT min(p.display_unit) AS unidad
    FROM dim.parameters p
    WHERE p.measurement = v.measurement
    HAVING count(DISTINCT p.display_unit) = 1
  ) pu ON true
  LEFT JOIN dim.site_types t ON t.site_type = v.sitio_tipo
  LEFT JOIN inventario.v_movimiento u
    ON u.instrument_id = v.instrument_id AND u.anulable
  -- El último vigente, se pueda anular o no (el de un recambio no se anula
  -- solo): el que lo dejó donde está. Es la salida de un equipo en
  -- mantenimiento, con la que se registra su mantenimiento (data V34).
  LEFT JOIN LATERAL (
    SELECT max(m.movimiento_id) AS movimiento_id
    FROM inventario.v_movimiento m
    WHERE m.instrument_id = v.instrument_id
      AND m.tipo <> 'anulacion' AND NOT m.anulado
  ) uv ON true
  ORDER BY t.sort_order NULLS LAST, v.sitio_nombre, v.measurement NULLS LAST,
           v.brand_name, v.model_name, v.serial_number`;

type Fecha = "instalado_desde" | "ubicado_desde" | "estado_desde";
type FilaInstrumento = Omit<Instrumento, Fecha> & Record<Fecha, Date | null>;

const iso = (d: Date | null) => d?.toISOString() ?? null;

export async function listarInstrumentos(): Promise<Instrumento[]> {
  const filas = await queryAiredb<FilaInstrumento>(INSTRUMENTOS);
  return filas.map((f) => ({
    ...f,
    instalado_desde: iso(f.instalado_desde),
    ubicado_desde: iso(f.ubicado_desde),
    estado_desde: iso(f.estado_desde),
  }));
}

/**
 * Lo que nombra a un equipo, para el título de su ficha y de la pestaña. `null`
 * si no está (un alta anulada: la ficha muestra igual su historia).
 */
export async function leerNombreEquipo(
  id: number,
): Promise<NombreEquipo | null> {
  const [fila] = await queryAiredb<NombreEquipo>(
    `SELECT brand_name AS marca, model_name AS modelo, serial_number AS serie
     FROM inventario.v_instrumentos WHERE instrument_id = $1`,
    [id],
  );
  return fila ?? null;
}

// ---- Movimientos -------------------------------------------------------------------

// El log de un equipo, del más nuevo al más viejo. Una anulación se lista como su propia
// fila (es un movimiento más), y la anulada lleva `anulado`.
const MOVIMIENTOS = `
  SELECT m.movimiento_id::int AS movimiento_id, m.tipo, m.instrument_id,
         m.brand_name AS marca, m.model_name AS modelo, m.serial_number AS serie,
         m.instante,
         m.origen_station_code, m.origen_measurement,
         m.destino_station_code, m.destino_measurement,
         m.cadencia_seg::float8 AS cadencia_seg,
         m.rango_operativo::float8 AS rango_operativo,
         m.origen_rol, m.destino_rol,
         m.origen_sitio_code, m.destino_sitio_code, m.estado,
         m.estado_resultante, m.proveedor_id, m.proveedor,
         m.provocado_por::int AS provocado_por,
         m.origen_montado_en_nombre AS origen_montado_en,
         m.destino_montado_en_nombre AS destino_montado_en,
         m.abre_mantenimiento_id::int AS abre_mantenimiento_id,
         m.cierra_mantenimiento_id::int AS cierra_mantenimiento_id,
         m.anula_a::int AS anula_a,
         m.motivo, m.registrado_por, m.registrado_en, m.procedencia,
         m.anulado, m.anulable
  FROM inventario.v_movimiento m
  WHERE m.instrument_id = $1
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
  origen_rol: Rol | null;
  destino_rol: Rol | null;
  origen_sitio_code: string | null;
  destino_sitio_code: string | null;
  estado: string | null;
  estado_resultante: string | null;
  proveedor_id: number | null;
  proveedor: string | null;
  provocado_por: number | null;
  origen_montado_en: string | null;
  destino_montado_en: string | null;
  abre_mantenimiento_id: number | null;
  cierra_mantenimiento_id: number | null;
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

// Un rol null es un puesto de antes de V32: hasta ahí todos publicaban (la
// vista ya lo completa; esto es por las dudas).
const puesto = (
  station_code: string | null,
  measurement: string | null,
  rol: Rol | null,
): Puesto | null =>
  station_code ? { station_code, measurement, rol: rol ?? "publica" } : null;

export async function listarMovimientos(
  f: ListarMovimientosFiltros,
): Promise<Movimiento[]> {
  const filas = await queryAiredb<FilaMovimiento>(MOVIMIENTOS, [
    f.instrument_id,
  ]);
  return filas.map((m) => ({
    movimiento_id: m.movimiento_id,
    tipo: m.tipo,
    instrument_id: m.instrument_id,
    marca: m.marca,
    modelo: m.modelo,
    serie: m.serie,
    instante: m.instante?.toISOString() ?? null,
    origen: puesto(m.origen_station_code, m.origen_measurement, m.origen_rol),
    destino: puesto(
      m.destino_station_code,
      m.destino_measurement,
      m.destino_rol,
    ),
    origen_sitio: m.origen_sitio_code,
    destino_sitio: m.destino_sitio_code,
    estado: m.estado,
    estado_resultante: m.estado_resultante,
    proveedor_id: m.proveedor_id,
    proveedor: m.proveedor,
    provocado_por: m.provocado_por,
    origen_montado_en: m.origen_montado_en,
    destino_montado_en: m.destino_montado_en,
    abre_mantenimiento_id: m.abre_mantenimiento_id,
    cierra_mantenimiento_id: m.cierra_mantenimiento_id,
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
  const [
    estaciones,
    measurements,
    modelos,
    sitios,
    estados,
    clases,
    tipos_mantenimiento,
  ] = await Promise.all([
    queryAiredb<CatalogoInventario["estaciones"][number]>(
      "SELECT station_code, station_name FROM dim.stations ORDER BY station_name",
    ),
    queryAiredb<{ measurement: string }>(
      "SELECT DISTINCT measurement FROM dim.parameters ORDER BY measurement",
    ),
    queryAiredb<CatalogoInventario["modelos"][number]>(
      // measurements: qué mide el modelo (data V32); null si nadie lo relevó.
      `SELECT model_id, brand_name AS marca, model_name AS modelo, clase,
                measurements
         FROM dim.models ORDER BY brand_name, model_name`,
    ),
    queryAiredb<CatalogoInventario["sitios"][number]>(
      // Todos, también los inactivos (data V27): la historia los nombra.
      // Como destino y en el filtro van solo los activos (sitiosActivos).
      // La estación de cada cabina: con ella se sabe quién mide ahí.
      `SELECT s.site_code AS sitio_code, s.site_name AS nombre,
                s.site_type AS tipo, s.is_active AS activo,
                st.station_code
         FROM dim.sites s JOIN dim.site_types t USING (site_type)
         LEFT JOIN dim.stations st ON st.site_id = s.site_id
         ORDER BY t.sort_order, s.site_name`,
    ),
    queryAiredb<CatalogoInventario["estados"][number]>(
      `SELECT estado, nombre, descripcion, final, deducido
         FROM dim.estados_equipo ORDER BY orden`,
    ),
    queryAiredb<CatalogoInventario["clases"][number]>(
      "SELECT clase, nombre, mide FROM dim.clases_equipo ORDER BY orden",
    ),
    queryAiredb<CatalogoInventario["tipos_mantenimiento"][number]>(
      `SELECT tipo, nombre, descripcion, de_equipo, de_sitio, con_patron,
                instantaneo
         FROM dim.tipos_mantenimiento ORDER BY orden`,
    ),
  ]);
  return {
    estaciones,
    measurements: measurements.map((m) => m.measurement),
    modelos,
    sitios,
    estados,
    clases,
    tipos_mantenimiento,
  };
}

// ---- Escritura ---------------------------------------------------------------------------

export type Consulta = <F>(text: string, params?: unknown[]) => Promise<F[]>;

/**
 * Una transacción de escritura con la zona de Buenos Aires: los mensajes de
 * error de las funciones citan instantes ("tiene un movimiento posterior (...
 * del 2026-10-01 15:00:00-03)"), y el usuario los lee en hora local, no en UTC.
 * Los valores que se escriben no cambian: son timestamptz.
 */
export function escribir<T>(
  fn: (consulta: Consulta) => Promise<T>,
): Promise<T> {
  return transaccionDeEscritura(async (consulta) => {
    await consulta("SET LOCAL TimeZone = 'America/Argentina/Buenos_Aires'");
    return fn(consulta);
  });
}

/** Da de alta un aparato, sin instalarlo. Devuelve su instrument_id. */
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
        // La cadencia: null, la base toma la del modelo (data V35).
        null,
        pedido.rango_operativo ?? null,
        pedido.instante,
        pedido.motivo,
        usuario,
      ],
    );
    return fila.instrument_id;
  });
}

/**
 * Cambia de estado (y de lugar), da de baja o monta una bomba. Devuelve el id
 * del movimiento; en un recambio, el del que entra (el del que sale queda
 * `provocado_por` ese). Con `mantenimiento`, la salida abre uno en la misma
 * transacción; con `cierre`, la vuelta cierra el abierto (data V34); con
 * `hecho`, va con un mantenimiento hecho donde está el equipo (BAIRE-190). Si la
 * base rechaza el mantenimiento, el movimiento tampoco queda.
 */
export async function registrarMovimiento(
  pedido: MovimientoPedido,
  usuario: string,
): Promise<{ movimiento_id: number; mantenimiento_id: number | null }> {
  return escribir(async (consulta) => {
    const hecho = pedido.tipo === "baja" ? null : pedido.hecho;
    // El hecho en el lugar se registra ANTES de mover: la base lo ubica donde
    // estaba el equipo al empezar, y si empieza con el movimiento ya sería el
    // sitio nuevo.
    let mantenimiento_id: number | null = hecho
      ? await registrarHecho(consulta, pedido.instrument_id, hecho, usuario)
      : null;
    const [fila] = await consulta<{ movimiento_id: string }>(
      ...llamada(pedido, usuario),
    );
    // bigint llega como string desde pg.
    const movimiento_id = Number(fila.movimiento_id);
    if (hecho && cierraConElMovimiento(hecho)) {
      // El movimiento lo cierra: así quedan vinculados, y anularlo lo reabre.
      await consulta(
        `SELECT inventario.cerrar_mantenimiento(
           $1, $2, NULL, $3, $4, NULL, NULL, $5, $6)`,
        [
          mantenimiento_id,
          pedido.instante,
          hecho.realizado_por,
          movimiento_id,
          JSON.stringify(hecho.repuestos),
          usuario,
        ],
      );
    }
    if (pedido.tipo === "cambio_estado" && pedido.mantenimiento) {
      const m = pedido.mantenimiento;
      const [abierto] = await consulta<{ id: string }>(
        `SELECT inventario.registrar_mantenimiento(
           $1, $2, NULL, NULL, NULL, $3, NULL, NULL, $4, $5, NULL, NULL, $6, $7) AS id`,
        [
          m.tipo,
          pedido.instrument_id,
          m.descripcion,
          m.remito,
          movimiento_id,
          JSON.stringify(m.repuestos),
          usuario,
        ],
      );
      mantenimiento_id = Number(abierto.id);
    }
    if (pedido.tipo !== "baja" && pedido.cierre) {
      const c = pedido.cierre;
      await consulta(
        `SELECT inventario.cerrar_mantenimiento(
           $1, $2, $3, $4, $5, NULL, NULL, $6, $7)`,
        [
          c.mantenimiento_id,
          pedido.instante,
          c.trabajo,
          c.realizado_por,
          movimiento_id,
          JSON.stringify(c.repuestos),
          usuario,
        ],
      );
      mantenimiento_id = c.mantenimiento_id;
    }
    return { movimiento_id, mantenimiento_id };
  });
}

/** Una configuración es un instante: la base la cierra sola al registrarla. */
const esInstante = (h: HechoPedido) => h.tipo === "configuracion";
const cierraConElMovimiento = (h: HechoPedido) => h.terminado && !esInstante(h);

/**
 * El mantenimiento hecho en el lugar. Terminado, se registra abierto y lo
 * cierra el movimiento, con sus repuestos: es la forma que tiene la base de
 * vincular un mantenimiento que no es una salida.
 */
async function registrarHecho(
  consulta: Consulta,
  instrument_id: number,
  h: HechoPedido,
  usuario: string,
): Promise<number> {
  const [fila] = await consulta<{ id: string }>(
    `SELECT inventario.registrar_mantenimiento(
       $1, $2, NULL, $3, $4, $5, $6, $7, $8, NULL, $9, $10, $11, $12) AS id`,
    [
      h.tipo,
      instrument_id,
      h.inicio,
      esInstante(h) ? h.inicio : null,
      h.descripcion,
      h.realizado_por,
      h.proveedor_id ?? null,
      h.remito,
      h.equipos.length > 0 ? h.equipos : null,
      h.cilindros.length > 0 ? h.cilindros : null,
      cierraConElMovimiento(h) ? null : JSON.stringify(h.repuestos),
      usuario,
    ],
  );
  return Number(fila.id);
}

function llamada(
  pedido: MovimientoPedido,
  usuario: string,
): [string, unknown[]] {
  switch (pedido.tipo) {
    case "cambio_estado":
      // data V32: estado, sitio, contaminante (midiendo y a prueba), el
      // proveedor de mantenimiento, y en un recambio a qué estado y sitio pasa
      // el que medía, y con qué proveedor.
      return [
        "SELECT inventario.cambiar_estado($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11) AS movimiento_id",
        [
          pedido.instrument_id,
          pedido.estado,
          pedido.sitio,
          pedido.measurement ?? null,
          pedido.instante,
          pedido.motivo,
          usuario,
          pedido.saliente?.estado ?? null,
          pedido.saliente?.sitio ?? null,
          pedido.proveedor_id ?? null,
          pedido.saliente?.proveedor_id ?? null,
        ],
      ];
    case "baja":
      return [
        "SELECT inventario.baja($1, $2, $3, $4) AS movimiento_id",
        [pedido.instrument_id, pedido.instante, pedido.motivo, usuario],
      ];
    case "montar_bomba":
      return [
        "SELECT inventario.montar_bomba($1, $2, $3, $4, $5) AS movimiento_id",
        [
          pedido.instrument_id,
          pedido.equipo_id,
          pedido.instante,
          pedido.motivo,
          usuario,
        ],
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
