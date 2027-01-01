import "server-only";
import { queryAiredb } from "@/db/airedb";
import { esEstacion } from "@/lib/estaciones";
import type { Posiciones } from "./mapa";

// La posición es del sitio (dim.sites, data V27), la misma que usa el mapa del ICA.
const SQL_POSICIONES = `
  SELECT s.station_code AS codigo,
         si.site_latitude::float8  AS lat,
         si.site_longitude::float8 AS lon
  FROM dim.stations s
  JOIN dim.sites si ON si.site_id = s.site_id
  WHERE si.site_latitude IS NOT NULL AND si.site_longitude IS NOT NULL`;

/** Dónde está cada cabina, para los mapas de /estaciones (BAIRE-177). */
export async function fetchPosiciones(): Promise<Posiciones> {
  const filas = await queryAiredb<{ codigo: string; lat: number; lon: number }>(
    SQL_POSICIONES,
    [],
  );
  const posiciones: Posiciones = {};
  for (const { codigo, lat, lon } of filas) {
    if (esEstacion(codigo)) posiciones[codigo] = { lat, lon };
  }
  return posiciones;
}
