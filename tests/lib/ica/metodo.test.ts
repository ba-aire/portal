// @vitest-environment node
//
// Las fórmulas del modal "Cómo se calcula" son LaTeX que KaTeX dibuja en el
// navegador, con throwOnError: un LaTeX roto rompería el modal en producción.
// Acá se compilan todas, en modo estricto, para que falle el CI y no el modal.
import katex from "katex";
import { describe, expect, it } from "vitest";
import { CONVERSION, type Formula, METODO } from "@/lib/ica/metodo";

const formulas: Array<[string, Formula]> = [
  ...Object.entries(METODO).flatMap(([indice, t]) =>
    t.resumen.flatMap((p, i) =>
      p.formula
        ? [[`${indice}, párrafo ${i}`, p.formula] as [string, Formula]]
        : [],
    ),
  ),
  ["conversión", CONVERSION.formula],
];

function compilar(tex: string, bloque: boolean) {
  return katex.renderToString(tex, {
    displayMode: bloque,
    throwOnError: true,
    strict: "error",
  });
}

describe("fórmulas del modal", () => {
  it("la EPA tiene la del NowCast y la de la interpolación", () => {
    const tex = METODO.EPA.resumen.flatMap((p) =>
      p.formula ? [p.formula.tex.join(" ")] : [],
    );
    expect(tex).toHaveLength(2);
    expect(tex[0]).toContain("NowCast");
    expect(tex[1]).toContain("I_p");
  });

  it.each(formulas)(
    "%s: compila en KaTeX, la fórmula y cada símbolo",
    (_, f) => {
      for (const parte of f.tex) {
        expect(() => compilar(parte, true)).not.toThrow();
      }
      for (const [simbolo] of f.donde) {
        expect(() => compilar(simbolo, false)).not.toThrow();
      }
    },
  );

  // Coma decimal, como en todo el portal: en LaTeX va entre llaves, o KaTeX
  // le agrega el espacio de una coma de lista ("0, 5").
  it("los decimales usan coma entre llaves", () => {
    const nowcast = METODO.EPA.resumen.find((p) =>
      p.formula?.tex.some((t) => t.includes("NowCast")),
    );
    expect(nowcast?.formula?.tex.join(" ")).toContain("0{,}5");
  });
});
