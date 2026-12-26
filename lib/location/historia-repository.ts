import { queryAiredb } from "@/db/airedb";
import {
  completarMinutos,
  enColumnas,
  estadoDePrioridad,
  type Historia,
  PRIORIDAD_STATUS,
  type PuntoMinuto,
  rangoHoras,
  rangoMinutos,
} from "./historia";
import type { Location } from "./models";

// La última hora minuto a minuto, desde bronze, y los últimos 7 días hora
// a hora, desde silver. Ver historia.ts.

/** Tabla de bronze → los campos que se promedian por minuto. Lista fija: nada
 * del request entra al SQL. */
const CAMPOS_MINUTO = {
  co: ["co"],
  nox: ["no", "no2", "nox"],
  o3: ["o3"],
  so2: ["so2"],
  pm10: ["pm10"],
  pm25: ["pm25"],
} as const;

/** Lo que se lee por hora de silver: lo mismo que se grafica por minuto. */
const PARAMETROS_HORA: string[] = Object.values(CAMPOS_MINUTO).flat();

const CASO_PRIORIDAD = `CASE status ${Object.entries(PRIORIDAD_STATUS)
  .map(([s, p]) => `WHEN '${s}' THEN ${p}`)
  .join(" ")} ELSE 0 END`;

const SQL_MINUTOS = Object.entries(CAMPOS_MINUTO)
  .map(
    ([m, campos]) => `
  SELECT '${m}' AS measurement, date_trunc('minute', "time") AS t,
         jsonb_build_object(${campos.map((c) => `'${c}', avg(${c})`).join(", ")}) AS valores,
         max(${CASO_PRIORIDAD}) AS prioridad
  FROM bronze.${m}
  WHERE location = $1 AND "time" >= $2 AND "time" < $3
  GROUP BY 2`,
  )
  .join("\n  UNION ALL");

const SQL_HORAS = `
  SELECT h.ts_hour AS t, h.parameter_code, h.value_con_alarma AS valor,
         h.value IS NULL AS en_alarma
  FROM silver.hourly_reading h
  JOIN dim.stations s USING (station_id)
  WHERE s.station_code = $1 AND h.parameter_code = ANY($2)
    AND h.ts_hour >= $3 AND h.ts_hour < $4
  ORDER BY 1`;

type FilaMinuto = {
  measurement: string;
  t: Date;
  valores: Record<string, number | string | null>;
  prioridad: number | null;
};
type FilaHoraSql = {
  t: Date;
  parameter_code: string;
  valor: string | null;
  en_alarma: boolean;
};

const aNumero = (v: number | string | null | undefined) => {
  if (v == null) return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
};

export async function fetchHistoria(
  location: Location,
  ahora = new Date(),
): Promise<Historia> {
  const m = rangoMinutos(ahora);
  const h = rangoHoras(ahora);
  const [filasMin, filasHora] = await Promise.all([
    queryAiredb<FilaMinuto>(SQL_MINUTOS, [location, m.desde, m.hasta]),
    queryAiredb<FilaHoraSql>(SQL_HORAS, [
      location,
      PARAMETROS_HORA,
      h.desde,
      h.hasta,
    ]),
  ]);

  const minutos: Record<string, PuntoMinuto[]> = {};
  for (const measurement of Object.keys(CAMPOS_MINUTO)) {
    const propias = filasMin
      .filter((f) => f.measurement === measurement)
      .map((f) => ({
        t: f.t.toISOString(),
        valores: Object.fromEntries(
          Object.entries(f.valores).map(([k, v]) => [k, aNumero(v)]),
        ),
        estado: estadoDePrioridad(f.prioridad),
      }));
    minutos[measurement] = completarMinutos(propias, m.desde);
  }

  const horas = enColumnas(
    filasHora.map((f) => ({
      t: f.t,
      parametro: f.parameter_code,
      valor: aNumero(f.valor),
      enAlarma: f.en_alarma,
    })),
    h.desde,
  );

  return { minutos, horas };
}
