import "server-only";
import { queryAiredb } from "@/db/airedb";
import { CODIGOS_ESTACION, type Estacion } from "@/lib/estaciones";
import { type Avisos, avisosDe } from "./avisos";
import type { InstrumentoVigente } from "./instrumentos";
import { fetchLastMinuteByLocation } from "./repository";
import { applyFreshnessCheck } from "./service";

const SQL = `
  SELECT s.station_code AS estacion, a.measurement, m.brand_name AS marca,
         m.model_name AS modelo, i.serial_number AS serie
  FROM inventario.v_estadia a
  JOIN dim.stations s           ON s.station_id = a.station_id
  JOIN inventario.instruments i ON i.instrument_id = a.instrument_id
  JOIN dim.models m             ON m.model_id = i.model_id
  WHERE a.periodo @> now()`;

async function leer(): Promise<Avisos> {
  const [filas, ...lecturas] = await Promise.all([
    queryAiredb<InstrumentoVigente & { estacion: Estacion }>(SQL),
    ...CODIGOS_ESTACION.map(async (codigo) =>
      applyFreshnessCheck(await fetchLastMinuteByLocation(codigo)),
    ),
  ]);
  return Object.fromEntries(
    CODIGOS_ESTACION.map((codigo, i) => [
      codigo,
      avisosDe(
        filas.filter((f) => f.estacion === codigo),
        lecturas[i],
      ),
    ]),
  );
}

// El menú está en todas las páginas de todos los usuarios y la respuesta es la
// misma para todos: se lee una vez cada 20 s, no una vez por persona.
const VIGENCIA_MS = 20_000;
let memo: { hasta: number; avisos: Promise<Avisos> } | null = null;

export function fetchAvisos(ahora = Date.now()): Promise<Avisos> {
  if (memo && ahora < memo.hasta) return memo.avisos;
  const avisos = leer();
  const propio = { hasta: ahora + VIGENCIA_MS, avisos };
  memo = propio;
  // Un error no queda guardado: el próximo pedido vuelve a leer.
  avisos.catch(() => {
    if (memo === propio) memo = null;
  });
  return avisos;
}
