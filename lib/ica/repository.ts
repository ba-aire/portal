import { queryAiredb } from "@/db/airedb";
import type { IcaCategoria, IcaEstacionTipo, Indice } from "./models";

// El índice de calidad del aire sale de las vistas gold.v_ica_* de airedb, que
// declara ba-aire/data (V16, V17 y R__indice_v_ica.sql). Acá no se calcula nada:
// ni cortes, ni truncados, ni NowCast. Qué significa cada columna está en
// data/docs/indice-calidad-aire.md.
//
// Las vistas traen los DOS índices en formato largo, con una columna `indice`.
// Toda consulta la filtra: sin ese filtro vendrían mezcladas categorías que no
// significan lo mismo.

// Hasta dónde se mira hacia atrás para encontrar la última hora con índice de
// cada estación. gold nunca tiene la hora en curso, así que lo normal es que la
// última sea de hace una o dos horas. Más allá de esto, la estación sale "sin
// índice" en vez de mostrar como actual un valor de la mañana.
//
// Además acota la consulta: el filtro por ts_hour llega al índice de la tabla de
// gold; sin él, la vista recorre toda la historia.
export const VENTANA = "6 hours";

export type FilaEstacion = {
  station_code: string;
  station_name: string;
  latitude: number | null;
  longitude: number | null;
  station_type: string | null;
  station_zone: string | null;
  station_description: string | null;
  ts_hour: Date | null;
  categoria: number | null;
  categoria_nombre: string | null;
  color_hex: string | null;
  valor: number | null;
  contaminante_principal: string | null;
  // Los tres arreglos vienen en el mismo orden: del peor contaminante al mejor.
  contaminantes: string[] | null;
  categorias: number[] | null;
  subindices: Array<number | null> | null;
  indice_completo: boolean | null;
  /** json_agg de DETALLE: null si la estación no tiene índice. */
  concentraciones: Array<{
    parameter_code: string;
    ventana: string | null;
    concentracion: number | null;
    unidad: string | null;
    medido: number | null;
    unidad_medida: string | null;
  }> | null;
};

// Una fila por estación de dim.stations, tenga índice o no: el LEFT JOIN deja a
// la que no tiene con las columnas del índice en NULL, y así sigue en el mapa.
// Tipo y descripción salen de dim.stations (V16); las coordenadas, de su sitio
// (dim.sites, data V27: son del lugar, no de la publicación).
//
// Las dos consultas comparten todo menos el filtro de la vista: la última hora
// de cada estación dentro de la ventana, o una hora exacta (el selector de hora).
const COLUMNAS = `
  SELECT s.station_code, s.station_name,
         si.site_latitude::float8  AS latitude,
         si.site_longitude::float8 AS longitude,
         s.station_type, s.station_zone, s.station_description,
         i.ts_hour, i.categoria, i.categoria_nombre, i.color_hex, i.valor,
         i.contaminante_principal, i.contaminantes, i.categorias, i.subindices,
         i.indice_completo, d.concentraciones
  FROM dim.stations s
  JOIN dim.sites si ON si.site_id = s.site_id`;

// El detalle de cada contaminante de la hora que se eligió para la estación:
// la concentración que entró al índice, con su ventana y su unidad, y el
// promedio horario medido (gold.v_hourly), que en el índice europeo es lo que
// se pasó a µg/m³. Sale de la misma vista de la que sale gold.v_ica_horario,
// filtrada por el mismo índice ($1) y por la hora de la fila de arriba: la
// igualdad sobre ts_hour llega al índice de gold. No se convierte nada acá.
const DETALLE = `
  LEFT JOIN LATERAL (
    SELECT json_agg(json_build_object(
             'parameter_code', c.parameter_code,
             'ventana',        c.ventana,
             'concentracion',  c.concentracion,
             'unidad',         c.unidad,
             'medido',         h.value,
             'unidad_medida',  p.display_unit)) AS concentraciones
    FROM gold.v_ica_horario_contaminante c
    JOIN dim.parameters p ON p.parameter_code = c.parameter_code
    LEFT JOIN gold.v_hourly h
      ON h.station_id = c.station_id
     AND h.parameter_code = c.parameter_code
     AND h.ts_hour = c.ts_hour
     AND h.is_valid
    WHERE c.indice = $1
      AND c.station_id = s.station_id
      AND c.ts_hour = i.ts_hour
  ) d ON true`;

const SQL_ESTACIONES = `${COLUMNAS}
  LEFT JOIN LATERAL (
    SELECT *
    FROM gold.v_ica_horario v
    WHERE v.indice = $1
      AND v.station_id = s.station_id
      AND v.ts_hour >= now() - $2::interval
    ORDER BY v.ts_hour DESC
    LIMIT 1
  ) i ON true${DETALLE}
  ORDER BY s.station_code`;

// Una hora exacta, sin buscar hacia atrás: en el selector, una estación que no
// tiene índice a esa hora sale "sin índice". Si se cayera a la hora anterior,
// al mover el selector se repetiría el mismo valor como si fuera de cada hora.
// La igualdad sobre ts_hour llega al índice de gold igual que el rango de arriba.
const SQL_ESTACIONES_EN_HORA = `${COLUMNAS}
  LEFT JOIN LATERAL (
    SELECT *
    FROM gold.v_ica_horario v
    WHERE v.indice = $1
      AND v.station_id = s.station_id
      AND v.ts_hour = $2::timestamptz
    LIMIT 1
  ) i ON true${DETALLE}
  ORDER BY s.station_code`;

const SQL_CATEGORIAS = `
  SELECT categoria, nombre, color_hex
  FROM indice.v_categoria
  WHERE indice = $1
  ORDER BY categoria`;

// Los nombres para mostrar (NO₂, PM₂.₅) son de dim.parameters, como en el resto
// del portal. La meteo no participa de ningún índice.
const SQL_PARAMETROS = `
  SELECT parameter_code, display_name
  FROM dim.parameters
  WHERE measurement <> 'meteo'`;

/**
 * El índice de cada estación. Sin hora, la última que tenga cada una dentro de
 * la ventana; con hora (inicio de la hora), el de esa hora exacta.
 */
export function fetchIcaEstaciones(
  indice: Indice,
  hora: Date | null = null,
): Promise<FilaEstacion[]> {
  if (hora) {
    return queryAiredb<FilaEstacion>(SQL_ESTACIONES_EN_HORA, [
      indice,
      hora.toISOString(),
    ]);
  }
  return queryAiredb<FilaEstacion>(SQL_ESTACIONES, [indice, VENTANA]);
}

/** Las seis categorías del índice, con su nombre y color, para la leyenda. */
export function fetchIcaCategorias(indice: Indice): Promise<IcaCategoria[]> {
  return queryAiredb<IcaCategoria>(SQL_CATEGORIAS, [indice]);
}

/** parameter_code -> nombre para mostrar. */
export async function fetchNombresDeParametros(): Promise<
  Record<string, string>
> {
  const filas = await queryAiredb<{
    parameter_code: string;
    display_name: string;
  }>(SQL_PARAMETROS);
  return Object.fromEntries(
    filas.map((f) => [f.parameter_code, f.display_name]),
  );
}

// --- Cómo se calcula (el modal de información) --------------------------------
//
// Las tablas del modal salen de las mismas tablas de cortes con las que data
// calcula el índice (schema `indice`, V17): lo que el lector ve es lo que se
// aplica, sin copiar un número en el portal.

export type FilaTramoEpa = {
  parameter_code: string;
  nombre: string;
  window_code: string;
  unidad: string;
  c_lo: string;
  c_hi: string;
  abierto: boolean;
  categoria: number;
};

// Los cortes van como TEXTO: el numeric guarda la escala con que se cargó
// ("0.070"), y como número se perdería el cero que imprime la tabla.
//
// Los cortes VIGENTES HOY de la Tabla 6 del TAD: la tabla guarda también los de
// PM2.5 de 2012, que rigieron hasta el 5-may-2024 y no se muestran. La
// categoría de cada tramo es la del rango del AQI que cubre (i_lo).
const SQL_TRAMOS_EPA = `
  SELECT a.parameter_code, p.display_name AS nombre, a.window_code, a.unidad,
         a.c_lo::text AS c_lo, a.c_hi::text AS c_hi, a.abierto, k.categoria
  FROM indice.epa_aqi a
  JOIN dim.parameters p ON p.parameter_code = a.parameter_code
  JOIN indice.epa_aqi_categoria k
    ON a.i_lo BETWEEN k.i_lo AND coalesce(k.i_hi, a.i_lo)
  WHERE (a.vigente_desde IS NULL OR a.vigente_desde <= current_date)
    AND (a.vigente_hasta IS NULL OR a.vigente_hasta > current_date)
  ORDER BY a.parameter_code, a.window_code, a.i_lo`;

export type FilaTramoEea = {
  parameter_code: string;
  nombre: string;
  unidad: string;
  categoria: number;
  c_lo: string;
  c_hi: string | null;
};

// La Tabla 5.2 del ETC HE Report 2024/17: una banda por contaminante y
// categoría, en µg/m³ y para la concentración horaria.
const SQL_TRAMOS_EEA = `
  SELECT e.parameter_code, p.display_name AS nombre, e.unidad, e.categoria,
         e.c_lo_publicado::text AS c_lo, e.c_hi::text AS c_hi
  FROM indice.eea_eaqi e
  JOIN dim.parameters p ON p.parameter_code = e.parameter_code
  ORDER BY e.parameter_code, e.categoria`;

export type FilaConversion = {
  parameter_code: string;
  nombre: string;
  masa_molar: number;
  temperatura_k: number;
  presion_kpa: number;
  factor: number;
};

// El factor (µg/m³ por ppb) lo calcula la misma función que usa la vista,
// indice.a_ugm3(), aplicada a 1 ppb: el portal no repite la cuenta.
const SQL_CONVERSION = `
  SELECT c.parameter_code, p.display_name AS nombre,
         c.masa_molar::float8 AS masa_molar,
         c.temperatura_k::float8 AS temperatura_k,
         c.presion_kpa::float8 AS presion_kpa,
         indice.a_ugm3(c.parameter_code, 1)::float8 AS factor
  FROM indice.conversion_masa c
  JOIN dim.parameters p ON p.parameter_code = c.parameter_code
  ORDER BY c.parameter_code`;

// El tipo de cada estación es NUESTRA clasificación (taxonomía europea, ver
// data/docs/indice-calidad-aire.md), no un dato oficial del GCBA: decide qué
// contaminantes necesita un índice completo, y el modal lo dice así.
const SQL_ESTACIONES_TIPO = `
  SELECT station_code, station_name, station_type
  FROM dim.stations
  ORDER BY station_name`;

/** Las estaciones de la red con su tipo. */
export function fetchEstacionesTipo(): Promise<IcaEstacionTipo[]> {
  return queryAiredb<IcaEstacionTipo>(SQL_ESTACIONES_TIPO);
}

/** Los tramos vigentes del AQI de la EPA (Tabla 6 del TAD). */
export function fetchTramosEpa(): Promise<FilaTramoEpa[]> {
  return queryAiredb<FilaTramoEpa>(SQL_TRAMOS_EPA);
}

/** Las bandas del índice europeo (Tabla 5.2 del informe de la EEA). */
export function fetchTramosEea(): Promise<FilaTramoEea[]> {
  return queryAiredb<FilaTramoEea>(SQL_TRAMOS_EEA);
}

/** Masa molar, condición de referencia y factor de cada gas del índice europeo. */
export function fetchConversion(): Promise<FilaConversion[]> {
  return queryAiredb<FilaConversion>(SQL_CONVERSION);
}

// --- Calendario de una estación ------------------------------------------------

export type FilaDia = {
  dia: string;
  categoria: number;
  categoria_nombre: string | null;
  color_hex: string | null;
  valor: number | null;
  contaminante_principal: string | null;
  indice_completo: boolean | null;
};

// El índice DIARIO de gold.v_ica_diario (data V17): en la EPA, el AQI diario
// oficial (PM con el promedio del día, O₃ y CO con la peor móvil de 8 h, NO₂ y
// SO₂ con la peor hora); en la europea, la peor hora del día. La vista solo
// trae días cerrados.
//
// Se filtra por `dia_inicio`, que es la columna de gold y llega a su índice
// (`dia` es una expresión: filtrar por ella recorre toda la historia). La
// estación va por su station_id, en una subconsulta: es columna de agrupación
// de la vista y el filtro baja hasta gold.
const SQL_DIARIO = `
  SELECT d.dia::text AS dia, d.categoria, d.categoria_nombre, d.color_hex,
         d.valor, d.contaminante_principal, d.indice_completo
  FROM gold.v_ica_diario d
  WHERE d.indice = $1
    AND d.station_id = (SELECT station_id FROM dim.stations WHERE station_code = $2)
    AND d.dia_inicio >= $3::timestamptz
  ORDER BY d.dia_inicio`;

/** El índice diario de una estación desde `desde` (inicio de un día local). */
export function fetchIcaDiario(
  indice: Indice,
  estacion: string,
  desde: Date,
): Promise<FilaDia[]> {
  return queryAiredb<FilaDia>(SQL_DIARIO, [
    indice,
    estacion,
    desde.toISOString(),
  ]);
}
