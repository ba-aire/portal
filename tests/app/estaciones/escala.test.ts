import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * `escala.css` es la única fuente de los tamaños de la página de una
 * estación por franja de pantalla: las tres franjas tienen que definir las
 * mismas variables, cada mínimo por debajo de su máximo, y la franja grande
 * nunca más chica que la de notebook.
 */
const css = readFileSync(
  join(process.cwd(), "app/(main)/estaciones/components/escala.css"),
  "utf8",
).replace(/\/\*[\s\S]*?\*\//g, "");

function franja(desde: number, hasta?: number): Record<string, number> {
  const texto = css.slice(desde, hasta);
  return Object.fromEntries(
    [...texto.matchAll(/(--[\w-]+):\s*(\d+)px;/g)].map((m) => [
      m[1],
      Number(m[2]),
    ]),
  );
}

const iNotebook = css.indexOf("@media (width >= 64rem)");
const iGrande = css.indexOf("@media (width >= 120rem)");
const franjas = {
  movil: franja(0, iNotebook),
  notebook: franja(iNotebook, iGrande),
  grande: franja(iGrande),
};

describe("escala.css", () => {
  it("tiene las tres franjas, en orden", () => {
    expect(iNotebook).toBeGreaterThan(0);
    expect(iGrande).toBeGreaterThan(iNotebook);
  });

  it("las tres franjas definen las mismas variables", () => {
    const nombres = Object.keys(franjas.movil).sort();
    expect(nombres.length).toBeGreaterThan(15);
    expect(Object.keys(franjas.notebook).sort()).toEqual(nombres);
    expect(Object.keys(franjas.grande).sort()).toEqual(nombres);
  });

  it.each(Object.entries(franjas))(
    "en %s cada mínimo es menor que su máximo",
    (_, f) => {
      for (const [nombre, valor] of Object.entries(f)) {
        if (!nombre.endsWith("-min")) continue;
        // El alto mínimo de la fila de Detallada no tiene máximo: crece.
        const maximo = f[nombre.replace(/-min$/, "-max")];
        if (maximo === undefined) continue;
        expect(valor, nombre).toBeLessThan(maximo);
      }
    },
  );

  it("la franja grande no achica nada de la de notebook", () => {
    for (const [nombre, valor] of Object.entries(franjas.notebook)) {
      expect(franjas.grande[nombre], nombre).toBeGreaterThanOrEqual(valor);
    }
  });
});
