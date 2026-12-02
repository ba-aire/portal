import { describe, expect, it } from "vitest";
import { partesFormula } from "@/components/con-subindices";

describe("partesFormula", () => {
  it("baja el punto de PM₂.₅ junto con los dígitos", () => {
    expect(partesFormula("PM₂.₅")).toEqual([
      { texto: "PM", sub: false },
      { texto: "2.5", sub: true },
    ]);
  });

  it("convierte todos los tramos del texto", () => {
    expect(partesFormula("PM₁₀ y PM₂.₅")).toEqual([
      { texto: "PM", sub: false },
      { texto: "10", sub: true },
      { texto: " y PM", sub: false },
      { texto: "2.5", sub: true },
    ]);
    expect(partesFormula("NOₓ totales")).toEqual([
      { texto: "NO", sub: false },
      { texto: "x", sub: true },
      { texto: " totales", sub: false },
    ]);
  });

  it("un punto que no está entre subíndices queda afuera", () => {
    expect(partesFormula("NO₂. Fin")).toEqual([
      { texto: "NO", sub: false },
      { texto: "2", sub: true },
      { texto: ". Fin", sub: false },
    ]);
  });

  it("un texto sin subíndices sale entero", () => {
    expect(partesFormula("CO")).toEqual([{ texto: "CO", sub: false }]);
  });
});
