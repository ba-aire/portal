import "server-only";
import { queryAiredb } from "@/db/airedb";
import type { Location } from "./models";

/** Lo que dice la ficha de un equipo al lado de su frente (BAIRE-164). */
export interface FichaEquipo {
  /** Para el link a /inventario/equipos/[id]. */
  instrument_id: number;
  /** Desde cuándo está en la estación, ISO: el sitio, no el puesto. */
  desde: string | null;
  rango_operativo: number | null;
  rango_unidad: string | null;
  limite_deteccion: number | null;
  limite_deteccion_unidad: string | null;
  /** El último mantenimiento no anulado, abierto o cerrado. */
  mantenimiento: { tipo: string; inicio: string; abierto: boolean } | null;
}

/**
 * Un instrumento instalado HOY en la estación (BAIRE-93): qué frente se dibuja
 * y los datos de su ficha. Sale de las estadías vigentes de airedb.
 *
 * Lee `inventario.v_estadia`, la interfaz del inventario desde data V22 (ADR
 * 0018 de infra): las estadías que se editan en /inventario.
 */
export interface InstrumentoVigente {
  /** Tabla de bronze que alimenta: co, nox, o3, so2, pm10, pm25, meteo. */
  measurement: string;
  /** Como en dim.models: siempre en mayúsculas (THERMO, ACOEM, ECOTECH...). */
  marca: string;
  /** Como en dim.models: 42i, SERINUS30, T100u, BAM1020... */
  modelo: string;
  serie: string;
  ficha?: FichaEquipo;
}

/** Un cilindro conectado en la cabina: el patrón con que se calibra. */
export interface CilindroConectado {
  cilindro_id: number;
  /** co, no, so2. */
  parametro: string;
  concentracion: number;
  unidad: string;
  /** AAAA-MM-DD. */
  vence_el: string;
  dias_para_vencer: number;
}

/** De dónde es la estación, como lo publica el GCBA; null lo que no esté. */
export interface ZonaEstacion {
  zona: string | null;
  transito: string | null;
  fuentes: string | null;
}

// La estación viaja como $1. Vigente = la estadía cuyo `periodo`
// ([installed_on, removed_on)) contiene el instante de la consulta: el mismo
// rango con que silver atribuye cada minuto. La unidad del rango sale igual que
// en el inventario (lib/inventario/repository.ts): la de los parámetros que
// mide, si es una sola, o la del límite de detección.
const SQL_INSTRUMENTOS = `
  SELECT a.measurement, m.brand_name AS marca, m.model_name AS modelo,
         i.serial_number AS serie,
         json_build_object(
           'instrument_id', a.instrument_id,
           'desde', v.ubicado_desde,
           'rango_operativo', v.rango_operativo::float8,
           'rango_unidad', COALESCE(pu.unidad, m.limite_deteccion_unidad),
           'limite_deteccion', m.limite_deteccion::float8,
           'limite_deteccion_unidad', m.limite_deteccion_unidad,
           'mantenimiento', mt.dato
         ) AS ficha
  FROM inventario.v_estadia a
  JOIN dim.stations s             ON s.station_id = a.station_id
  JOIN inventario.instruments i   ON i.instrument_id = a.instrument_id
  JOIN dim.models m               ON m.model_id = i.model_id
  JOIN inventario.v_instrumentos v ON v.instrument_id = a.instrument_id
  LEFT JOIN LATERAL (
    SELECT min(p.display_unit) AS unidad
    FROM dim.parameters p
    WHERE p.measurement = a.measurement
    HAVING count(DISTINCT p.display_unit) = 1
  ) pu ON true
  LEFT JOIN LATERAL (
    SELECT json_build_object('tipo', t.tipo_nombre, 'inicio', t.inicio,
                             'abierto', t.abierto) AS dato
    FROM inventario.v_mantenimientos t
    WHERE t.instrument_id = a.instrument_id AND NOT t.anulado
    ORDER BY t.inicio DESC, t.mantenimiento_id DESC
    LIMIT 1
  ) mt ON true
  WHERE s.station_code = $1
    AND a.periodo @> now()
  ORDER BY a.measurement`;

const SQL_CILINDROS = `
  SELECT c.cilindro_id, c.parameter_code AS parametro,
         c.concentracion::float8 AS concentracion, c.unidad,
         c.vence_el::text AS vence_el, c.dias_para_vencer
  FROM inventario.v_cilindros c
  JOIN dim.sites t    ON t.site_code = c.sitio_code
  JOIN dim.stations s ON s.site_id = t.site_id
  WHERE s.station_code = $1 AND c.en_uso AND NOT c.de_baja
  ORDER BY array_position(ARRAY['no', 'co', 'so2'], c.parameter_code)`;

const SQL_ZONA = `
  SELECT station_zone AS zona, station_traffic AS transito,
         station_fixed_sources AS fuentes
  FROM dim.stations WHERE station_code = $1`;

export async function fetchInstrumentosVigentes(
  location: Location,
): Promise<InstrumentoVigente[]> {
  return queryAiredb<InstrumentoVigente>(SQL_INSTRUMENTOS, [location]);
}

export async function fetchCilindrosConectados(
  location: Location,
): Promise<CilindroConectado[]> {
  return queryAiredb<CilindroConectado>(SQL_CILINDROS, [location]);
}

export async function fetchZona(
  location: Location,
): Promise<ZonaEstacion | null> {
  const [fila] = await queryAiredb<ZonaEstacion>(SQL_ZONA, [location]);
  return fila ?? null;
}
