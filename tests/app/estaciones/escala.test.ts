import { describe, expect, it } from "vitest";
import {
  FRANJAS,
  LECTURA,
  TEXTO,
  TEXTO_LECTURA,
  VARIABLES,
} from "@/app/(main)/estaciones/components/escala";

type Tres = readonly [number, number, number];

/**
 * Las clases que dicen una fila de la tabla: la de móvil sin variante, y
 * `lg:` y `tv:` solo donde cambia respecto de la franja anterior.
 */
function escalones(clase: (px: number) => string, [m, n, g]: Tres): string {
  const partes = [clase(m)];
  if (n !== m) partes.push(`lg:${clase(n)}`);
  if (g !== n) partes.push(`tv:${clase(g)}`);
  return partes.join(" ");
}

describe("escala.ts", () => {
  it.each(Object.entries(FRANJAS.variables))(
    "la variable --%s dice lo que la tabla",
    (nombre, valores) => {
      expect(VARIABLES[nombre as keyof typeof VARIABLES]).toBe(
        escalones((px) => `[--${nombre}:${px}px]`, valores),
      );
    },
  );

  it.each(Object.entries(FRANJAS.texto))(
    "la letra %s dice lo que la tabla",
    (nombre, valores) => {
      expect(TEXTO[nombre as keyof typeof TEXTO]).toBe(
        escalones((px) => `text-[${px}px]`, valores),
      );
    },
  );

  it.each(Object.entries(LECTURA))(
    "la letra %s de una tarjeta dice lo que la tabla",
    (nombre, { movil, piso, cqi, techo }) => {
      expect(TEXTO_LECTURA[nombre as keyof typeof TEXTO_LECTURA]).toBe(
        `text-[${movil}px] mediana:text-[clamp(${piso}px,${cqi}cqi,${techo}px)]`,
      );
    },
  );

  it("la franja grande no achica nada de la de notebook", () => {
    for (const grupo of Object.values(FRANJAS)) {
      for (const [nombre, valores] of Object.entries(grupo)) {
        const [, notebook, grande] = valores as Tres;
        expect(grande, nombre).toBeGreaterThanOrEqual(notebook);
      }
    }
  });
});
