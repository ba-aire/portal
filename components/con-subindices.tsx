import { Fragment, type ReactNode } from "react";

// Unicode no tiene punto ni coma en subíndice: en "PM₂.₅" el punto queda en la
// línea de base, más alto que el 2 y el 5, y se lee como un punto a media
// altura. Por eso los subíndices se dibujan con <sub>, que baja el separador
// junto con los dígitos. Se convierten TODOS los tramos (NO₂, PM₁₀...), no solo
// los que llevan separador, para que "PM₁₀ y PM₂.₅" tenga un solo tamaño.

const DIGITOS = "₀₁₂₃₄₅₆₇₈₉";
// Dígitos en subíndice, con a lo sumo un separador entre dos de ellos ("₂.₅").
const TRAMO = /[₀-₉]+(?:[.,][₀-₉]+)?|ₓ/g;

function aNormal(tramo: string): string {
  return [...tramo]
    .map((c) => {
      const i = DIGITOS.indexOf(c);
      if (i !== -1) return String(i);
      return c === "ₓ" ? "x" : c;
    })
    .join("");
}

/** Partes de un texto: lo normal tal cual, y cada tramo en subíndice aparte. */
export function partesFormula(
  texto: string,
): Array<{ texto: string; sub: boolean }> {
  const partes: Array<{ texto: string; sub: boolean }> = [];
  let desde = 0;
  for (const m of texto.matchAll(TRAMO)) {
    const i = m.index ?? 0;
    if (i > desde) partes.push({ texto: texto.slice(desde, i), sub: false });
    partes.push({ texto: aNormal(m[0]), sub: true });
    desde = i + m[0].length;
  }
  if (desde < texto.length)
    partes.push({ texto: texto.slice(desde), sub: false });
  return partes;
}

/**
 * Un texto con fórmulas químicas ("PM₂.₅", "NO₂") con los subíndices en <sub>.
 * Solo para nodos de React: en un atributo (title, aria-label) o en un archivo
 * exportado el texto va tal cual.
 */
export function ConSubindices({ texto }: { texto: string }): ReactNode {
  return partesFormula(texto).map((p, i) =>
    p.sub ? (
      // biome-ignore lint/suspicious/noArrayIndexKey: las partes no cambian de orden
      <sub key={i}>{p.texto}</sub>
    ) : (
      // biome-ignore lint/suspicious/noArrayIndexKey: las partes no cambian de orden
      <Fragment key={i}>{p.texto}</Fragment>
    ),
  );
}
