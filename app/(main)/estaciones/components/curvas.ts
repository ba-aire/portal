/**
 * @file Las cuentas de las curvas de /estaciones: de la historia a una serie, y
 * de la serie a sus tramos, su eje y su resumen. Sin React.
 */
import type { TarjetaAnalizador } from "@/lib/location/frentes";
import {
  type EstadoMinuto,
  type Historia,
  HORA_MS,
} from "@/lib/location/historia";
import { MODELOS_FRENTE } from "./frentes/modelos";

export const PERIODOS = [
  { valor: "h1", nombre: "1 h", largo: "la última hora" },
  { valor: "h24", nombre: "24 h", largo: "las últimas 24 horas" },
  { valor: "d7", nombre: "7 días", largo: "los últimos 7 días" },
] as const;
export type Periodo = (typeof PERIODOS)[number]["valor"];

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

/** La serie de un equipo en un período; vacía sin historia. */
export function serieDe(
  t: TarjetaAnalizador,
  historia: Historia | null,
  periodo: Periodo,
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

/** Los períodos en calibración o alarma, para sombrearlos. */
export function rachas(estados: EstadoMinuto[]): Tramo[] {
  const r: Tramo[] = [];
  estados.forEach((e, i) => {
    if (e !== "alarma" && e !== "calibracion") return;
    const ultima = r[r.length - 1];
    if (ultima?.estado === e && ultima.hasta === i - 1) ultima.hasta = i;
    else r.push({ estado: e, desde: i, hasta: i });
  });
  return r;
}

/** Mínimo, promedio y máximo de los puntos en OK; null si no hay ninguno. */
export function resumen(
  valores: Array<number | null>,
  estados: EstadoMinuto[],
): { min: number; prom: number; max: number; parcial: boolean } | null {
  const ok = valores.filter(
    (v, i): v is number => v != null && estados[i] === "ok",
  );
  if (!ok.length) return null;
  return {
    min: Math.min(...ok),
    prom: ok.reduce((a, b) => a + b, 0) / ok.length,
    max: Math.max(...ok),
    parcial: ok.length < valores.filter((v) => v != null).length,
  };
}

/** Un path con los puntos de un tramo; uno solo es un segmento de largo cero,
 * que con las puntas redondas se ve como un punto. */
export function camino(puntos: Array<[number, number]>): string {
  const f = (p: [number, number]) => `${p[0].toFixed(1)} ${p[1].toFixed(1)}`;
  if (puntos.length === 1) return `M${f(puntos[0])}L${f(puntos[0])}`;
  return puntos.map((p, i) => `${i ? "L" : "M"}${f(p)}`).join("");
}

/**
 * El tope del eje: el primer número «redondo» (1, 2, 2,5 o 5 por una potencia
 * de 10) que no queda debajo de `max`. Así las marcas dicen 0, 20 y 40, no 0,
 * 17,3 y 34,6.
 */
export function topeRedondo(max: number): number {
  if (!(max > 0)) return 1;
  const base = 10 ** Math.floor(Math.log10(max));
  for (const f of [1, 2, 2.5, 5, 10]) {
    const tope = f * base;
    if (tope >= max * (1 - 1e-9)) return tope;
  }
  return 10 * base;
}

/** Las marcas del eje de valores, de 0 al tope, todas redondas. */
export function marcasDeValor(tope: number, alto: number): number[] {
  const mantisa = Math.round((tope / 10 ** Math.floor(Math.log10(tope))) * 10);
  const n = alto > 120 ? (mantisa === 20 ? 4 : 5) : mantisa === 25 ? 1 : 2;
  return Array.from({ length: n + 1 }, (_, i) => (tope * i) / n);
}

/** «0», «0,5», «20», «2,5»: sin ceros de más. */
export const textoMarca = (v: number) =>
  v.toLocaleString("es-AR", { maximumFractionDigits: 3, useGrouping: false });

/** Argentina no tiene horario de verano desde 2009. */
const DESFASE_MS = 3 * HORA_MS;

/** Los índices que llevan hora (o día) abajo: a la hora en punto local. */
export function marcasDeTiempo(
  tiempos: number[],
  periodo: Periodo,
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
