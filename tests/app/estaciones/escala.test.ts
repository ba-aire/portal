import { describe, expect, it } from "vitest";
import {
  ESCALA_ESTACION,
  TEXTO,
  TEXTO_LECTURA,
} from "@/app/(main)/estaciones/components/escala";
import { altoLecturas } from "@/app/(main)/estaciones/components/lecturas";

const px = (clases: string) =>
  [...clases.matchAll(/text-\[(\d+)px\]/g)].map((m) => Number(m[1]));

describe("escala.ts", () => {
  it.each(Object.entries({ ...TEXTO, ...TEXTO_LECTURA }))(
    "la letra %s es fija y legible",
    (_, clases) => {
      // Ni con la pantalla (`lg:`, `2xl:`, `vw`) ni con la tarjeta (`cqi`).
      for (const c of clases.split(" "))
        expect(c).toMatch(/^(mediana:)?text-\[\d+px\]$/);
      for (const n of px(clases)) expect(n).toBeGreaterThanOrEqual(12);
    },
  );

  it("un valor medido no pasa de 28 px fuera de un teléfono", () => {
    expect(px(TEXTO_LECTURA.valor).at(-1)).toBeLessThanOrEqual(28);
  });

  it("las variables no dependen de la pantalla", () => {
    for (const v of ESCALA_ESTACION.split(" "))
      expect(v).toMatch(/^\[--[a-z-]+:\d+px\]$/);
  });

  it.each([
    [0, 556],
    [1, 556],
    [5, 556],
    [7, 672],
    [8, 672],
  ])("con %i lecturas, la vista ocupa hasta %i px", (n, alto) => {
    expect(altoLecturas(n)).toBe(alto);
  });
});
