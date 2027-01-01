import { describe, expect, it } from "vitest";
import {
  type FilaRepuesto,
  faltaEnFilas,
} from "@/app/(main)/mantenimiento/components/lineas-repuestos";

const FILA: FilaRepuesto = {
  clave: 1,
  accion: "llevar",
  repuesto_id: 4,
  cantidad: "2",
  sitio: "cifa",
};

describe("faltaEnFilas", () => {
  it("una fila completa no le falta nada", () => {
    expect(faltaEnFilas([FILA], ["llevar", "consumo"])).toBeNull();
  });
  it("«Se lleva» cuando el equipo ya no sale se vuelve a preguntar, no se descarta (BAIRE-191)", () => {
    expect(faltaEnFilas([FILA], ["consumo"])).toContain("«Se lleva»");
    expect(
      faltaEnFilas([{ ...FILA, accion: "consumo" }], ["consumo"]),
    ).toBeNull();
  });
  it("pide el repuesto, una cantidad positiva y de dónde sale", () => {
    const falta = (c: Partial<FilaRepuesto>) =>
      faltaEnFilas([{ ...FILA, ...c }], ["llevar"]);
    expect(falta({ repuesto_id: null })).toContain("repuesto");
    expect(falta({ cantidad: "0" })).toContain("positiva");
    expect(falta({ sitio: "" })).toContain("de dónde");
  });
});
