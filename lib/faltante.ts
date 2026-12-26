/**
 * Lo que le falta a un formulario para que su botón funcione, dicho en una
 * frase: el motivo de un botón inactivo (`components/boton-inactivo.tsx`).
 * Cada requisito es `[se cumple, qué decir si no]`, en el orden del
 * formulario; se dice el primero que no se cumple.
 */
export type Requisito = readonly [cumple: boolean, falta: string];

/** El primer requisito que no se cumple, o null si están todos. */
export function faltante(requisitos: readonly Requisito[]): string | null {
  return requisitos.find(([cumple]) => !cumple)?.[1] ?? null;
}

/** El motivo escrito, con su largo mínimo. */
export function requisitoMotivo(motivo: string, minimo: number): Requisito {
  return [
    motivo.trim().length >= minimo,
    `Escribí el motivo: al menos ${minimo} caracteres.`,
  ];
}

/** La fecha y hora del movimiento, leída como hora de Buenos Aires. */
export function requisitoInstante(iso: string | null): Requisito {
  return [iso !== null, "Falta la fecha y hora, o no es válida."];
}
