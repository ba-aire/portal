import { describe, expect, it } from "vitest";
import {
  COLUMNAS_LECTURA,
  ESCALA_ESTACION,
  TEXTO,
  TEXTO_LECTURA,
} from "@/app/(main)/estaciones/components/escala";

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

  it("las tarjetas de lectura no bajan de su ancho mínimo ni pasan de cinco por fila", () => {
    const [telefono, resto] = COLUMNAS_LECTURA.split(" ");
    // Con 200 px entra una sola en un teléfono (hasta 411 px de contenido).
    expect(telefono).toContain("minmax(min(100%,200px),1fr)");
    // 48 px son los cuatro espacios de `gap-3`.
    expect(resto).toContain("minmax(max(174px,(100%-48px)/5),1fr)");
  });

  it("un valor medido no pasa de 28 px fuera de un teléfono", () => {
    expect(px(TEXTO_LECTURA.valor).at(-1)).toBeLessThanOrEqual(28);
  });

  it("las variables no dependen de la pantalla", () => {
    for (const v of ESCALA_ESTACION.split(" "))
      expect(v).toMatch(/^\[--[a-z-]+:\d+px\]$/);
  });
});
