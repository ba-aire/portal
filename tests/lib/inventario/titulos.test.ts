import { describe, expect, it } from "vitest";
import {
  pestanaCilindro,
  pestanaEquipo,
  pestanaRepuesto,
  tituloCilindro,
  tituloEquipo,
  tituloRepuesto,
} from "@/lib/inventario/titulos";

const equipo = { marca: "Thermo", modelo: "49iQ", serie: "1180640001" };
const cilindro = { numero_cilindro: "CC12345", gas: "SO2" };
const repuesto = { marca: "Thermo", numero_parte: "101023-00" };

describe("títulos de las fichas", () => {
  it("nombran lo que muestran, como se escribe", () => {
    expect(tituloEquipo(equipo)).toBe("Thermo 49iQ");
    expect(tituloCilindro(cilindro)).toBe("Cilindro CC12345");
    expect(tituloRepuesto(repuesto)).toBe("Thermo 101023-00");
  });

  it("la pestaña suma lo que distingue a dos iguales", () => {
    expect(pestanaEquipo(equipo)).toBe(
      "BA Aire - Thermo 49iQ · N.º 1180640001",
    );
    expect(pestanaCilindro(cilindro)).toBe("BA Aire - Cilindro CC12345 · SO2");
    expect(pestanaRepuesto(repuesto)).toBe("BA Aire - Thermo 101023-00");
  });

  it("sin nombre (un alta anulada, airedb caída), la de siempre", () => {
    expect(pestanaEquipo(null)).toBe("BA Aire - Ficha del equipo");
    expect(pestanaCilindro(null)).toBe("BA Aire - Ficha del cilindro");
    expect(pestanaRepuesto(null)).toBe("BA Aire - Ficha del repuesto");
  });
});
