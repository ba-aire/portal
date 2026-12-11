import { describe, expect, it } from "vitest";
import {
  AltaSchema,
  ListarMovimientosSchema,
  MovimientoSchema,
} from "@/lib/inventario/models";

const ALTA = {
  marca: "THERMO",
  modelo: "42i",
  serie: "X1",
  cadencia_seg: 5,
  instante: "2026-10-01T15:00:00-03:00",
  motivo: "Llega de fábrica",
};

describe("AltaSchema", () => {
  it("acepta un alta, con o sin cadencia", () => {
    expect(AltaSchema.safeParse(ALTA).success).toBe(true);
    expect(AltaSchema.safeParse({ ...ALTA, cadencia_seg: null }).success).toBe(
      true,
    );
  });

  it("el alta no instala: un lugar en el pedido se ignora", () => {
    const r = AltaSchema.safeParse({
      ...ALTA,
      instalar_en: { station_code: "cifa", measurement: "nox" },
    });
    expect(r.success).toBe(true);
    expect(r.data).not.toHaveProperty("instalar_en");
  });

  it("el instante lleva zona y va al minuto", () => {
    expect(
      AltaSchema.safeParse({ ...ALTA, instante: "2026-10-01T15:00" }).success,
    ).toBe(false);
    expect(
      AltaSchema.safeParse({ ...ALTA, instante: "2026-10-01T15:00:30-03:00" })
        .success,
    ).toBe(false);
    expect(
      AltaSchema.safeParse({ ...ALTA, instante: "2026-10-01T18:00:00Z" })
        .success,
    ).toBe(true);
  });

  it("el motivo tiene al menos 10 caracteres", () => {
    expect(AltaSchema.safeParse({ ...ALTA, motivo: "corto" }).success).toBe(
      false,
    );
  });
});

describe("MovimientoSchema", () => {
  const BASE = {
    instrument_id: 3,
    instante: "2026-10-01T15:00:00-03:00",
    motivo: "Sale a taller por falla",
  };

  it("instalar y mudar piden destino; retirar no", () => {
    expect(
      MovimientoSchema.safeParse({ ...BASE, tipo: "instalacion" }).success,
    ).toBe(false);
    expect(
      MovimientoSchema.safeParse({
        ...BASE,
        tipo: "mudanza",
        destino: { station_code: "cifa", measurement: "o3" },
      }).success,
    ).toBe(true);
    expect(
      MovimientoSchema.safeParse({ ...BASE, tipo: "retiro" }).success,
    ).toBe(true);
  });

  it("no hay otros tipos: el alta y la anulación tienen su propia ruta", () => {
    expect(MovimientoSchema.safeParse({ ...BASE, tipo: "alta" }).success).toBe(
      false,
    );
    expect(
      MovimientoSchema.safeParse({ ...BASE, tipo: "anulacion" }).success,
    ).toBe(false);
  });

  it("los códigos de lugar son códigos, no texto libre", () => {
    expect(
      MovimientoSchema.safeParse({
        ...BASE,
        tipo: "mudanza",
        destino: { station_code: "cifa'; drop", measurement: "o3" },
      }).success,
    ).toBe(false);
  });
});

describe("ListarMovimientosSchema", () => {
  it("exige un equipo: el log completo no se lista", () => {
    expect(ListarMovimientosSchema.safeParse({}).success).toBe(false);
    expect(
      ListarMovimientosSchema.safeParse({ instrument_id: "14" }).success,
    ).toBe(true);
    expect(
      ListarMovimientosSchema.safeParse({ instrument_id: "abc" }).success,
    ).toBe(false);
  });
});
