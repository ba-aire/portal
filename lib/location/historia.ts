/**
 * @file El pasado reciente de una estación, para las curvas y la barra de
 * estados de /estaciones (BAIRE-93). Funciones puras y tipos: la consulta está
 * en historia-repository.ts.
 *
 * Dos escalas:
 *  - minutos: los últimos 60, desde bronze (el mismo crudo que el valor en
 *    vivo, sin esperar a que corra silver). Un punto por minuto con el promedio
 *    de sus lecturas y el PEOR status del minuto, como el agregador del colector.
 *  - horas: las últimas 24 completas, desde silver.hourly_reading (`value_raw`),
 *    solo para el BAM 1020, que da un valor por hora (silver ya le corrige el
 *    desfase de una hora, V13 en data).
 */

/** Estado de una marca de la barra: ok y alarma se distinguen por color, la
 * calibración va rayada y "nada" es un minuto sin lecturas. */
export type EstadoMinuto = "ok" | "alarma" | "calibracion" | "nada";

export interface PuntoMinuto {
  /** Inicio del minuto, ISO. */
  t: string;
  /** Promedio del minuto por campo de bronze (co, no, no2, nox...). */
  valores: Record<string, number | null>;
  estado: EstadoMinuto;
}

export interface PuntoHora {
  /** Inicio de la hora, ISO. */
  t: string;
  valor: number | null;
}

export interface Historia {
  /** Measurement de bronze → los 60 minutos, del más viejo al actual. */
  minutos: Record<string, PuntoMinuto[]>;
  /** parameter_code → las 24 horas, de la más vieja a la última completa. */
  horas: Record<string, PuntoHora[]>;
}

export const MINUTOS = 60;
export const HORAS = 24;

/**
 * Prioridad de los status de bronze: la misma tabla que `STATUS_PRIORITY` del
 * colector (core/status.py) y su agregador Starlark. El SQL devuelve el máximo
 * del minuto y esto lo traduce.
 */
export const PRIORIDAD_STATUS: Record<string, number> = {
  c: 7,
  m: 6,
  w: 5,
  a: 4,
  s: 3,
  z: 2,
  v: 1,
  k: 0,
};

export function estadoDePrioridad(prioridad: number | null): EstadoMinuto {
  if (prioridad == null) return "nada";
  // c (error de conexión, ya no se emite) y a: alarma.
  if (prioridad === 7 || prioridad === 4) return "alarma";
  // m, w, s, z: el equipo no está midiendo aire.
  if (prioridad >= 2) return "calibracion";
  return "ok";
}

const MINUTO_MS = 60_000;
const HORA_MS = 3_600_000;

/** Inicio del minuto (o de la hora) que contiene `d`. */
export const inicioDeMinuto = (d: Date) =>
  new Date(Math.floor(d.getTime() / MINUTO_MS) * MINUTO_MS);
export const inicioDeHora = (d: Date) =>
  new Date(Math.floor(d.getTime() / HORA_MS) * HORA_MS);

/** Los 60 minutos que terminan en el actual (incluido, aunque esté a medias). */
export function rangoMinutos(ahora: Date): { desde: Date; hasta: Date } {
  const actual = inicioDeMinuto(ahora);
  return {
    desde: new Date(actual.getTime() - (MINUTOS - 1) * MINUTO_MS),
    hasta: new Date(actual.getTime() + MINUTO_MS),
  };
}

/** Las 24 horas completas anteriores a la actual. */
export function rangoHoras(ahora: Date): { desde: Date; hasta: Date } {
  const hasta = inicioDeHora(ahora);
  return { desde: new Date(hasta.getTime() - HORAS * HORA_MS), hasta };
}

/**
 * Completa la serie: un lugar por minuto (o por hora) desde `desde`, aunque no
 * haya filas. Un minuto sin filas es un hueco en la curva y una marca "nada".
 */
export function completar<T extends { t: string }>(
  filas: T[],
  desde: Date,
  n: number,
  pasoMs: number,
  vacio: (t: string) => T,
): T[] {
  const por = new Map(filas.map((f) => [new Date(f.t).getTime(), f]));
  return Array.from({ length: n }, (_, i) => {
    const t = desde.getTime() + i * pasoMs;
    return por.get(t) ?? vacio(new Date(t).toISOString());
  });
}

export const completarMinutos = (filas: PuntoMinuto[], desde: Date) =>
  completar(filas, desde, MINUTOS, MINUTO_MS, (t) => ({
    t,
    valores: {},
    estado: "nada" as const,
  }));

export const completarHoras = (filas: PuntoHora[], desde: Date) =>
  completar(filas, desde, HORAS, HORA_MS, (t) => ({ t, valor: null }));
