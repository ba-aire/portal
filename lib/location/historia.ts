/**
 * @file El pasado reciente de una estación, para las curvas de /estaciones
 * (BAIRE-93, BAIRE-164). Funciones puras y tipos: la consulta está en
 * historia-repository.ts.
 *
 * Dos escalas:
 *  - minutos: los últimos 60, desde bronze (el mismo crudo que el valor en
 *    vivo, sin esperar a que corra silver). Un punto por minuto con el promedio
 *    de sus lecturas y el PEOR status del minuto, como el agregador del colector.
 *  - horas: las últimas 168 completas (7 días), desde silver.hourly_reading.
 *    Es `value_con_alarma`: entran los minutos medidos, también los de alarma,
 *    y no los de calibración, que miden el gas de un cilindro y no el aire (un
 *    span de 400 ppb aplastaba la semana). Una hora sin ningún minuto OK
 *    (`value` null) se marca en alarma. Silver ya le corrige al BAM 1020 su
 *    desfase de una hora (V13 en data).
 */

/** Estado de un punto de la curva; "nada" es un minuto sin lecturas. */
export type EstadoMinuto = "ok" | "alarma" | "calibracion" | "nada";

export interface PuntoMinuto {
  /** Inicio del minuto, ISO. */
  t: string;
  /** Promedio del minuto por campo de bronze (co, no, no2, nox...). */
  valores: Record<string, number | null>;
  estado: EstadoMinuto;
}

/**
 * Las horas viajan en columnas, sin un objeto por punto: son ocho parámetros
 * por 168 horas, y la página las pide una vez por minuto.
 */
export interface HistoriaHoras {
  /** Inicio de la primera hora, ISO; el resto va de a una hora. */
  desde: string;
  /** parameter_code → las 168 horas, de la más vieja a la última completa. */
  valores: Record<string, Array<number | null>>;
  /** parameter_code → los índices de las horas que solo tienen minutos en alarma. */
  enAlarma: Record<string, number[]>;
}

export interface Historia {
  /** Measurement de bronze → los 60 minutos, del más viejo al actual. */
  minutos: Record<string, PuntoMinuto[]>;
  horas: HistoriaHoras;
}

export const MINUTOS = 60;
export const HORAS = 168;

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

export const MINUTO_MS = 60_000;
export const HORA_MS = 3_600_000;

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

/** Las 168 horas completas (7 días) anteriores a la actual. */
export function rangoHoras(ahora: Date): { desde: Date; hasta: Date } {
  const hasta = inicioDeHora(ahora);
  return { desde: new Date(hasta.getTime() - HORAS * HORA_MS), hasta };
}

/**
 * Completa los minutos: un lugar por minuto desde `desde`, aunque no haya
 * filas. Un minuto sin filas es un hueco en la curva, en estado "nada".
 */
export function completarMinutos(
  filas: PuntoMinuto[],
  desde: Date,
): PuntoMinuto[] {
  const por = new Map(filas.map((f) => [new Date(f.t).getTime(), f]));
  return Array.from({ length: MINUTOS }, (_, i) => {
    const t = desde.getTime() + i * MINUTO_MS;
    return (
      por.get(t) ?? {
        t: new Date(t).toISOString(),
        valores: {},
        estado: "nada",
      }
    );
  });
}

export interface FilaHora {
  t: Date;
  parametro: string;
  valor: number | null;
  /** La hora no tiene ningún minuto OK: su valor sale solo de alarmas. */
  enAlarma: boolean;
}

/** Las horas en columnas, un lugar por hora desde `desde`; null si no hay fila. */
export function enColumnas(filas: FilaHora[], desde: Date): HistoriaHoras {
  const r: HistoriaHoras = {
    desde: desde.toISOString(),
    valores: {},
    enAlarma: {},
  };
  for (const f of filas) {
    const i = Math.round((f.t.getTime() - desde.getTime()) / HORA_MS);
    if (i < 0 || i >= HORAS) continue;
    r.valores[f.parametro] ??= new Array(HORAS).fill(null);
    r.valores[f.parametro][i] = f.valor;
    if (f.enAlarma && f.valor != null) {
      r.enAlarma[f.parametro] ??= [];
      r.enAlarma[f.parametro].push(i);
    }
  }
  return r;
}
