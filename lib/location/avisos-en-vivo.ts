import type { Estacion } from "@/lib/estaciones";
import type { Avisos, AvisosEstacion } from "./avisos";

/**
 * @file Los avisos que muestra el menú, en el navegador. Llegan de dos lados: la
 * consulta de cada minuto, para las cuatro estaciones, y la página de la estación
 * abierta, que recibe sus lecturas cada 5 s. Para esa estación manda la página: si
 * no, el menú seguía marcando una alarma que en la pantalla ya había terminado.
 */
const NINGUNO: Avisos = {};
let avisos: Avisos = NINGUNO;
let enVivo: Estacion | null = null;
const oyentes = new Set<() => void>();

function cambiar(nuevo: Avisos) {
  avisos = nuevo;
  for (const avisar of oyentes) avisar();
}

export function suscribirAvisos(avisar: () => void): () => void {
  oyentes.add(avisar);
  return () => {
    oyentes.delete(avisar);
  };
}

export const leerAvisos = (): Avisos => avisos;
/** En el servidor no hay ninguno: se piden al montar el menú. */
export const sinAvisos = (): Avisos => NINGUNO;

/** Lo que respondió la consulta: vale para todas menos la que está en vivo. */
export function recibirAvisos(nuevo: Avisos): void {
  cambiar(enVivo ? { ...nuevo, [enVivo]: avisos[enVivo] } : nuevo);
}

/** Lo que cuenta la página de la estación abierta con su última lectura. */
export function publicarAvisos(estacion: Estacion, propio: AvisosEstacion) {
  enVivo = estacion;
  cambiar({ ...avisos, [estacion]: propio });
}

/**
 * La página se cerró o se cortó la conexión: vuelve a mandar la consulta. Lo último
 * que contó queda hasta la próxima.
 */
export function soltarAvisos(): void {
  enVivo = null;
}
