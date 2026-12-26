// Cómo se llama cada ficha del inventario: su título (el h1) y el de la
// pestaña del navegador. El título es el nombre por el que se conoce a cada
// cosa, no «Ficha del equipo»: con varias fichas abiertas, las pestañas y el
// historial del navegador se distinguen. Lo usan la página (en el servidor,
// para la pestaña y el primer render) y la ficha (en el cliente), así que el
// título no cambia cuando llegan los datos.

const PREFIJO = "BA Aire - ";

export interface NombreEquipo {
  marca: string;
  modelo: string;
  serie: string;
}

export interface NombreCilindro {
  numero_cilindro: string;
  gas: string;
}

export interface NombreRepuesto {
  marca: string;
  numero_parte: string;
}

/** «Thermo 49iQ»: el número de serie va en la bajada. */
export function tituloEquipo(e: NombreEquipo): string {
  return `${e.marca} ${e.modelo}`;
}

/** «Cilindro CC12345»: el número estampado en el cilindro. */
export function tituloCilindro(c: NombreCilindro): string {
  return `Cilindro ${c.numero_cilindro}`;
}

/** «Thermo 101023-00»: la marca del fabricante y el número de parte. */
export function tituloRepuesto(r: NombreRepuesto): string {
  return `${r.marca} ${r.numero_parte}`;
}

/** La pestaña: «BA Aire - Thermo 49iQ · N.º 1180640001». */
export function pestanaEquipo(e: NombreEquipo | null): string {
  return e
    ? `${PREFIJO}${tituloEquipo(e)} · N.º ${e.serie}`
    : `${PREFIJO}Ficha del equipo`;
}

/** «BA Aire - Cilindro CC12345 · CO». */
export function pestanaCilindro(c: NombreCilindro | null): string {
  return c
    ? `${PREFIJO}${tituloCilindro(c)} · ${c.gas}`
    : `${PREFIJO}Ficha del cilindro`;
}

/** «BA Aire - Thermo 101023-00». */
export function pestanaRepuesto(r: NombreRepuesto | null): string {
  return r ? `${PREFIJO}${tituloRepuesto(r)}` : `${PREFIJO}Ficha del repuesto`;
}
