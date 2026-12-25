import { queryAiredb } from "@/db/airedb";
import {
  type Dias,
  type FilaDia,
  type FilaLimite,
  fechasDesde,
  limitesDe,
  rangoDias,
  VENTANAS,
  type Ventana,
  valoresPorDia,
} from "./dias";
import type { Location } from "./models";

// Los últimos 14 días cerrados, desde gold, y los límites vigentes de cada norma.
// Ver dias.ts.

const PARAMETROS = ["co", "no", "no2", "nox", "o3", "so2", "pm10", "pm25"];

const FECHA = (instante: string) =>
  `to_char((${instante}) AT TIME ZONE 'America/Argentina/Buenos_Aires', 'YYYY-MM-DD')`;

/** Las mismas ventanas y los mismos bordes que `reporte.mensual_excedencias`. */
const SQL_DIAS = `
  WITH est AS (SELECT station_id FROM dim.stations WHERE station_code = $1)
  SELECT '24h' AS ventana, parameter_code, ${FECHA("window_start")} AS fecha,
         value AS valor
  FROM gold.v_daily JOIN est USING (station_id)
  WHERE parameter_code = ANY($2) AND is_valid
    AND window_start >= $3 AND window_start < $4
  UNION ALL
  SELECT '8h', parameter_code, ${FECHA("window_end - INTERVAL '1 second'")},
         max(value)
  FROM gold.v_moving_8h JOIN est USING (station_id)
  WHERE parameter_code = ANY($2) AND is_valid
    -- window_end va de $3 (sin incluir) a $4; escrito sobre window_start, que es
    -- la columna con índice.
    AND window_start > $3::timestamptz - INTERVAL '8 hours'
    AND window_start <= $4::timestamptz - INTERVAL '8 hours'
  GROUP BY 2, 3
  UNION ALL
  SELECT '1h', parameter_code, ${FECHA("ts_hour")}, max(value)
  FROM gold.v_hourly JOIN est USING (station_id)
  WHERE parameter_code = ANY($2) AND is_valid
    AND ts_hour >= $3 AND ts_hour < $4
  GROUP BY 2, 3`;

const SQL_LIMITES = `
  SELECT l.autoridad, l.norma, l.parameter_code, l.window_code, p.unit,
         l.valor_vol, l.unidad_vol, l.valor_masa, l.unidad_masa
  FROM norma.v_limite_vigente l
  JOIN dim.parameters p USING (parameter_code)
  WHERE l.parameter_code = ANY($1) AND l.window_code = ANY($2)
    AND coalesce(l.is_moving, l.window_code = '8h') = (l.window_code = '8h')`;

type FilaDiaSql = {
  ventana: Ventana;
  parameter_code: string;
  fecha: string;
  valor: string | number;
};
type FilaLimiteSql = {
  autoridad: string;
  norma: string;
  parameter_code: string;
  window_code: Ventana;
  unit: string;
  valor_vol: string | null;
  unidad_vol: string | null;
  valor_masa: string | null;
  unidad_masa: string | null;
};

const aNumero = (v: string | null) => (v == null ? null : Number(v));

export async function fetchDias(
  location: Location,
  ahora = new Date(),
): Promise<Dias> {
  const { desde, hasta } = rangoDias(ahora);
  const [dias, limites] = await Promise.all([
    queryAiredb<FilaDiaSql>(SQL_DIAS, [location, PARAMETROS, desde, hasta]),
    queryAiredb<FilaLimiteSql>(SQL_LIMITES, [PARAMETROS, [...VENTANAS]]),
  ]);
  const fechas = fechasDesde(desde);
  return {
    fechas,
    valores: valoresPorDia(
      dias.map(
        (f): FilaDia => ({
          ventana: f.ventana,
          parametro: f.parameter_code,
          fecha: f.fecha,
          valor: Number(f.valor),
        }),
      ),
      fechas,
    ),
    limites: limitesDe(
      limites.map(
        (l): FilaLimite => ({
          autoridad: l.autoridad,
          norma: l.norma,
          parametro: l.parameter_code,
          ventana: l.window_code,
          unidad: l.unit,
          valorVol: aNumero(l.valor_vol),
          unidadVol: l.unidad_vol,
          valorMasa: aNumero(l.valor_masa),
          unidadMasa: l.unidad_masa,
        }),
      ),
    ),
  };
}
