import "server-only";
import { queryAiredb } from "@/db/airedb";
import type { Location } from "./models";

/**
 * Un instrumento instalado HOY en la estación, para dibujar su frente en
 * /estaciones (BAIRE-93). Sale de las estadías vigentes de airedb.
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
}

// La estación viaja como $1. Vigente = la estadía cuyo `periodo`
// ([installed_on, removed_on)) contiene el instante de la consulta: el mismo
// rango con que silver atribuye cada minuto.
const SQL = `
  SELECT a.measurement, m.brand_name AS marca, m.model_name AS modelo,
         i.serial_number AS serie
  FROM inventario.v_estadia a
  JOIN dim.stations s           ON s.station_id = a.station_id
  JOIN inventario.instruments i ON i.instrument_id = a.instrument_id
  JOIN dim.models m             ON m.model_id = i.model_id
  WHERE s.station_code = $1
    AND a.periodo @> now()
  ORDER BY a.measurement`;

export async function fetchInstrumentosVigentes(
  location: Location,
): Promise<InstrumentoVigente[]> {
  return queryAiredb<InstrumentoVigente>(SQL, [location]);
}
