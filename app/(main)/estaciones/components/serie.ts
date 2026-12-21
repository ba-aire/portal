/**
 * @file La serie de la curva de un analizador en /estaciones: los últimos 60
 * minutos de bronze, o las últimas 24 horas del BAM, desde la historia
 * (`lib/location/historia.ts`). La usan las filas de Detallada y las
 * tarjetas de la Compacta.
 */
import type {
  MeasurementAnalizador,
  TarjetaAnalizador,
} from "@/lib/location/frentes";
import type { EstadoMinuto, Historia } from "@/lib/location/historia";
import { MODELOS_FRENTE } from "./frentes/modelos";

/** Los campos de bronze de cada measurement, en el orden de sus lecturas. */
const CAMPOS: Record<MeasurementAnalizador, string[]> = {
  co: ["co"],
  nox: ["no", "no2", "nox"],
  o3: ["o3"],
  so2: ["so2"],
  pm10: ["pm10"],
  pm25: ["pm25"],
};

export interface SerieFila {
  /** Una línea por lectura (NO, NO₂ y NOₓ son tres), del punto más viejo al actual. */
  lineas: Array<Array<number | null>>;
  /** El estado de cada punto: la barra de marcas y el color de la curva. */
  marcas: EstadoMinuto[];
  /** El BAM da un valor por hora: sus últimas 24 horas, no la última hora. */
  horaria: boolean;
}

/** La curva y las marcas de una fila, desde la historia (vacías sin ella). */
export function serieDeFila(
  t: TarjetaAnalizador,
  historia: Historia | null,
): SerieFila {
  const horaria = t.clave ? MODELOS_FRENTE[t.clave]?.familia === "bam" : false;
  if (horaria) {
    const horas = historia?.horas[t.measurement] ?? [];
    return {
      horaria,
      lineas: [horas.map((h) => h.valor)],
      marcas: horas.map((h) => (h.valor == null ? "nada" : "ok")),
    };
  }
  const minutos = historia?.minutos[t.measurement] ?? [];
  return {
    horaria,
    lineas: CAMPOS[t.measurement].map((c) =>
      minutos.map((m) => m.valores[c] ?? null),
    ),
    marcas: minutos.map((m) => m.estado),
  };
}

/**
 * Solo los tramos en un estado, para pintarlos encima de su color. Entra
 * también el punto anterior: el segmento que llega al tramo va pintado.
 */
export function soloEn(
  valores: Array<number | null>,
  marcas: EstadoMinuto[],
  estado: EstadoMinuto,
): Array<number | null> {
  return valores.map((v, i) =>
    marcas[i] === estado || marcas[i + 1] === estado ? v : null,
  );
}
