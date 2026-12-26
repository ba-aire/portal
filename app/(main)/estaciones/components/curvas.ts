/**
 * @file Las cuentas de las curvas de /estaciones: de la historia a una serie, y
 * de la serie a sus tramos y su eje. Sin React.
 */
import type { TarjetaAnalizador } from "@/lib/location/frentes";
import {
  type EstadoMinuto,
  type Historia,
  HORA_MS,
} from "@/lib/location/historia";
import { MODELOS_FRENTE } from "./frentes/modelos";

export const PERIODOS = [
  {
    valor: "h1",
    nombre: "1 h",
    titulo: "Última hora",
    largo: "la última hora",
  },
  {
    valor: "h24",
    nombre: "24 h",
    titulo: "Últimas 24 horas",
    largo: "las últimas 24 horas",
  },
  {
    valor: "d7",
    nombre: "7 días",
    titulo: "Últimos 7 días",
    largo: "los últimos 7 días",
  },
  // No es una curva: una barra por día, con los límites (grafico-diario.tsx).
  {
    valor: "d14",
    nombre: "14 días",
    titulo: "Últimos 14 días",
    largo: "los últimos 14 días",
  },
] as const;
export type Periodo = (typeof PERIODOS)[number]["valor"];
export type PeriodoCurva = Exclude<Periodo, "d14">;

export interface Serie {
  /** Inicio de cada minuto u hora, en ms. */
  tiempos: number[];
  /** Código del parámetro → un valor por punto; null es un hueco. */
  valores: Record<string, Array<number | null>>;
  estados: EstadoMinuto[];
}

/** El BAM da un valor por hora: no tiene curva de la última hora. */
export const esHoraria = (t: TarjetaAnalizador) =>
  t.clave ? MODELOS_FRENTE[t.clave]?.familia === "bam" : false;

/**
 * Los períodos de cada gráfico, según cuántos entran: arriba lo de ahora, debajo de
 * dónde viene y, con lugar para tres, a su lado los 14 días con los límites. Lo que
 * no tiene gráfico propio queda en el selector del último.
 */
export function periodosDe(horaria: boolean, lugar: 1 | 2 | 3): Periodo[][] {
  if (lugar === 1) return [["h1", "h24", "d7", "d14"]];
  const [ahora, antes]: Periodo[][] = horaria
    ? [["h24"], ["d7"]]
    : [["h1"], ["h24", "d7"]];
  return lugar === 2 ? [ahora, [...antes, "d14"]] : [ahora, antes, ["d14"]];
}

/** La serie de un equipo en un período; vacía sin historia. */
export function serieDe(
  t: TarjetaAnalizador,
  historia: Historia | null,
  periodo: PeriodoCurva,
): Serie {
  const codigos = t.lecturas.map((l) => l.codigo);
  if (!historia) return { tiempos: [], valores: {}, estados: [] };
  if (periodo === "h1") {
    const minutos = historia.minutos[t.measurement] ?? [];
    return {
      tiempos: minutos.map((m) => new Date(m.t).getTime()),
      valores: Object.fromEntries(
        codigos.map((c) => [c, minutos.map((m) => m.valores[c] ?? null)]),
      ),
      estados: minutos.map((m) => m.estado),
    };
  }
  const { desde, valores, enAlarma } = historia.horas;
  const total = Math.max(0, ...codigos.map((c) => valores[c]?.length ?? 0));
  const n = periodo === "h24" ? Math.min(24, total) : total;
  const inicio = new Date(desde).getTime() + (total - n) * HORA_MS;
  const corte = (c: string) =>
    (valores[c] ?? new Array(total).fill(null)).slice(total - n);
  const alarma = new Set(codigos.flatMap((c) => enAlarma[c] ?? []));
  return {
    tiempos: Array.from({ length: n }, (_, i) => inicio + i * HORA_MS),
    valores: Object.fromEntries(codigos.map((c) => [c, corte(c)])),
    estados: Array.from({ length: n }, (_, i) =>
      codigos.every((c) => corte(c)[i] == null)
        ? "nada"
        : alarma.has(total - n + i)
          ? "alarma"
          : "ok",
    ),
  };
}

export interface Tramo {
  estado: "ok" | "calibracion" | "alarma";
  /** Índices del primer y el último punto, inclusive. */
  desde: number;
  hasta: number;
}

/**
 * La curva partida en tramos de un solo color. Un null la corta (un minuto sin
 * lecturas es un hueco, no una recta que lo cruza). El segmento que entra o sale
 * de una alarma va en rojo; entre el aire y una calibración no hay segmento: el
 * equipo pasa a medir otra cosa, y unirlos dibujaba una caída que no existió.
 */
export function tramos(
  valores: Array<number | null>,
  estados: EstadoMinuto[],
): Tramo[] {
  const de = (i: number): Tramo["estado"] =>
    estados[i] === "alarma" || estados[i] === "calibracion"
      ? (estados[i] as Tramo["estado"])
      : "ok";
  const r: Tramo[] = [];
  let actual: Tramo | null = null;
  const cerrar = () => {
    if (actual) r.push(actual);
    actual = null;
  };
  valores.forEach((v, i) => {
    if (v == null) {
      cerrar();
      return;
    }
    const estado = de(i);
    const previo: Tramo | null = actual;
    if (!previo) {
      actual = { estado, desde: i, hasta: i };
    } else if (previo.estado === estado) {
      previo.hasta = i;
    } else {
      const conCalibracion =
        estado === "calibracion" || previo.estado === "calibracion";
      if (!conCalibracion && previo.estado === "alarma") previo.hasta = i;
      cerrar();
      actual = {
        estado,
        desde: !conCalibracion && estado === "alarma" ? i - 1 : i,
        hasta: i,
      };
    }
  });
  cerrar();
  return r;
}

/** Un path con los puntos de un tramo; uno solo es un segmento de largo cero,
 * que con las puntas redondas se ve como un punto. */
export function camino(puntos: Array<[number, number]>): string {
  const f = (p: [number, number]) => `${p[0].toFixed(1)} ${p[1].toFixed(1)}`;
  if (puntos.length === 1) return `M${f(puntos[0])}L${f(puntos[0])}`;
  return puntos.map((p, i) => `${i ? "L" : "M"}${f(p)}`).join("");
}

/**
 * El relleno de un tramo: de la curva al eje, entre dos x. Pueden caer afuera de
 * los puntos: así una calibración o una alarma de un solo punto también se ve.
 */
export function area(
  puntos: Array<[number, number]>,
  base: number,
  [desde, hasta]: [number, number],
): string {
  return `${camino([
    [desde, base],
    [desde, puntos[0][1]],
    ...puntos,
    [hasta, puntos[puntos.length - 1][1]],
    [hasta, base],
  ])}Z`;
}

export interface Eje {
  desde: number;
  hasta: number;
  /** De `desde` a `hasta`, todas redondas. */
  marcas: number[];
}

/**
 * El eje de valores, ajustado a los datos: NO arranca en cero, así la curva usa el
 * alto del gráfico y se ve cómo cambia (como en Grafana). Los extremos y las marcas
 * son redondos (1, 2, 2,5 o 5 por una potencia de 10).
 *
 * El rango nunca es menor que el 10 % del valor ni que cinco unidades del último
 * decimal: sin ese piso, el ruido de un valor quieto llenaría el gráfico.
 */
export function ejeDeValores(
  valores: number[],
  decimales: number,
  alto: number,
): Eje {
  let min = Math.min(...valores);
  let max = Math.max(...valores);
  const piso = Math.max(
    5 * 10 ** -decimales,
    0.1 * Math.max(Math.abs(min), Math.abs(max)),
  );
  if (max - min < piso) {
    const medio = (min + max) / 2;
    // Centrado, pero sin bajar de cero si no hay valores negativos.
    min = min >= 0 ? Math.max(0, medio - piso / 2) : medio - piso / 2;
    max = min + piso;
  }
  // Una marca cada 32 px, más o menos, hasta ocho tramos: con pocas, los extremos
  // redondos caen lejos de los datos y la curva pierde alto.
  const tramos = Math.min(8, Math.max(2, Math.round(alto / 32)));
  const ideal = (max - min) / tramos;
  const potencia = 10 ** Math.floor(Math.log10(ideal));
  const paso =
    ([1, 2, 2.5, 5].find((f) => f * potencia >= ideal * (1 - 1e-9)) ?? 10) *
    potencia;
  // En pasos enteros, para no arrastrar el error de los decimales.
  const a = Math.floor(min / paso + 1e-9);
  const b = Math.ceil(max / paso - 1e-9);
  const marcas = Array.from({ length: b - a + 1 }, (_, i) =>
    Number(((a + i) * paso).toPrecision(12)),
  );
  return { desde: marcas[0], hasta: marcas[marcas.length - 1], marcas };
}

/** «0», «0,5», «20», «2,5»: sin ceros de más. */
export const textoMarca = (v: number) =>
  v.toLocaleString("es-AR", { maximumFractionDigits: 3, useGrouping: false });

/** Argentina no tiene horario de verano desde 2009. */
const DESFASE_MS = 3 * HORA_MS;

/** Los índices que llevan hora (o día) abajo: a la hora en punto local. */
export function marcasDeTiempo(
  tiempos: number[],
  periodo: PeriodoCurva,
  angosto: boolean,
): number[] {
  const MIN = 60_000;
  const cada = {
    h1: (angosto ? 20 : 10) * MIN,
    h24: (angosto ? 6 : 3) * HORA_MS,
    d7: 24 * HORA_MS,
  }[periodo];
  return tiempos.flatMap((t, i) => ((t - DESFASE_MS) % cada === 0 ? [i] : []));
}
