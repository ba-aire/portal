import { describe, expect, it } from "vitest";
import { faltante, requisitoInstante, requisitoMotivo } from "@/lib/faltante";

describe("faltante", () => {
  it("dice el primer requisito que no se cumple, en orden", () => {
    expect(
      faltante([
        [true, "a"],
        [false, "b"],
        [false, "c"],
      ]),
    ).toBe("b");
  });

  it("null con todos cumplidos o sin requisitos", () => {
    expect(faltante([[true, "a"]])).toBeNull();
    expect(faltante([])).toBeNull();
  });

  it("el motivo cuenta sin los espacios de los bordes", () => {
    expect(faltante([requisitoMotivo("  corto    ", 10)])).toBe(
      "Escribí el motivo: al menos 10 caracteres.",
    );
    expect(faltante([requisitoMotivo("bastante largo", 10)])).toBeNull();
  });

  it("la fecha y hora inválida llega como null", () => {
    expect(faltante([requisitoInstante(null)])).toMatch(/fecha y hora/);
    expect(
      faltante([requisitoInstante("2026-12-13T10:00:00-03:00")]),
    ).toBeNull();
  });
});
