// Los valores del período en la vista previa de /validacion (BAIRE-131): que
// quien registra vea el dato que quiere sacar (el pico, el negativo) y que el
// período lo abarca a él y a nada más. Los conteos por status no lo muestran.
//
// El corte depende del largo del período, para que uno de varios días no traiga
// miles de filas:
//   - hasta VALORES_MAX_MINUTOS: minuto a minuto (silver.minute_reading, valor y
//     status efectivo), con VALORES_CONTEXTO_MINUTOS antes y después;
//   - hasta VALORES_MAX_HORAS: hora a hora (el validado de gold y el crudo de
//     silver.hourly_reading.value_raw), con VALORES_CONTEXTO_HORAS antes y después;
//   - más largo: sin valores, con un aviso para acotar el período.
// Este archivo es puro: lo usa el repositorio (qué leer) y lo prueban los tests.

const MINUTO_MS = 60 * 1000;
const HORA_MS = 60 * MINUTO_MS;

export const VALORES_MAX_MINUTOS = 3 * 60;
export const VALORES_MAX_HORAS = 7 * 24;
export const VALORES_CONTEXTO_MINUTOS = 10;
export const VALORES_CONTEXTO_HORAS = 2;

export type ValorMinuto = { valor: number | null; status: string };
export type ValorHora = {
  /** gold.v_hourly.value, solo si la hora es válida hoy. */
  validado: number | null;
  /** La hora salió de una carga manual (data V19), no de los minutos. */
  cargada: boolean;
  /** silver.hourly_reading.value_raw: el promedio de todos los minutos. */
  crudo: number | null;
};

export type FilaValores<V> = {
  /** Inicio del minuto o de la hora, en hora publicada (ISO). */
  instante: string;
  /** El minuto cae en el período, o la hora lo toca. */
  dentro: boolean;
  /** Por parameter_code; falta la clave si no hay fila para ese parámetro. */
  valores: Record<string, V>;
};

export type ValoresVistaPrevia =
  | { resolucion: "minuto"; filas: FilaValores<ValorMinuto>[] }
  | { resolucion: "hora"; filas: FilaValores<ValorHora>[] }
  | { resolucion: "ninguna"; horas: number };

export type Resolucion = ValoresVistaPrevia["resolucion"];

export function resolucionDeValores(desde: Date, hasta: Date): Resolucion {
  const ms = hasta.getTime() - desde.getTime();
  if (ms <= VALORES_MAX_MINUTOS * MINUTO_MS) return "minuto";
  if (ms <= VALORES_MAX_HORAS * HORA_MS) return "hora";
  return "ninguna";
}

/** Las horas que toca el período (la primera puede empezar antes de `desde`). */
export function horasQueToca(desde: Date, hasta: Date): number {
  const inicio = Math.floor(desde.getTime() / HORA_MS) * HORA_MS;
  return Math.ceil((hasta.getTime() - inicio) / HORA_MS);
}

/**
 * Pasa las filas largas de la base (una por instante y parámetro, ordenadas por
 * instante) a una por instante, y marca las que caen en el período.
 */
export function pivotarValores<
  F extends { instante: Date; parameter_code: string },
  V,
>(
  filas: F[],
  dentro: (instante: Date) => boolean,
  valor: (fila: F) => V,
): FilaValores<V>[] {
  const porInstante = new Map<number, FilaValores<V>>();
  for (const f of filas) {
    const t = f.instante.getTime();
    let fila = porInstante.get(t);
    if (!fila) {
      fila = {
        instante: f.instante.toISOString(),
        dentro: dentro(f.instante),
        valores: {},
      };
      porInstante.set(t, fila);
    }
    fila.valores[f.parameter_code] = valor(f);
  }
  return [...porInstante.entries()]
    .sort(([a], [b]) => a - b)
    .map(([, fila]) => fila);
}

/** El minuto cae en [desde, hasta). */
export const minutoDentro = (desde: Date, hasta: Date) => (instante: Date) =>
  instante >= desde && instante < hasta;

/** La hora [instante, instante + 1 h) se superpone con [desde, hasta). */
export const horaDentro = (desde: Date, hasta: Date) => (instante: Date) =>
  instante < hasta && instante.getTime() + HORA_MS > desde.getTime();
