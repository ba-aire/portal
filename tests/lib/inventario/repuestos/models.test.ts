import { describe, expect, it } from "vitest";
import {
  AnularStockSchema,
  MovimientoStockSchema,
  RepuestoSchema,
} from "@/lib/inventario/repuestos/models";

const INSTANTE = "2026-12-01T10:00:00-03:00";
const MOTIVO = "Compra de prueba, remito 123";
const REPUESTO = {
  marca: " Met One ",
  numero_parte: "460130",
  descripcion: "Cinta de filtro del BAM 1020",
  unidad: "rollo",
  model_ids: [7, 7, 8],
};
const primerError = (r: {
  success: boolean;
  error?: { issues: { message: string }[] };
}) => r.error?.issues[0].message;

describe("RepuestoSchema", () => {
  it("recorta el texto y no repite modelos", () => {
    const r = RepuestoSchema.parse(REPUESTO);
    expect(r.marca).toBe("Met One");
    expect(r.model_ids).toEqual([7, 8]);
  });

  it("sin modelos es un genérico", () => {
    expect(
      RepuestoSchema.parse({ ...REPUESTO, model_ids: [] }).model_ids,
    ).toEqual([]);
  });

  it("rechaza lo que falta, con su mensaje", () => {
    expect(
      primerError(RepuestoSchema.safeParse({ ...REPUESTO, marca: " " })),
    ).toBe("Falta la marca");
    expect(
      primerError(RepuestoSchema.safeParse({ ...REPUESTO, descripcion: "ab" })),
    ).toBe("La descripción necesita al menos 3 caracteres");
    expect(
      primerError(
        RepuestoSchema.safeParse({ ...REPUESTO, unidad: "x".repeat(21) }),
      ),
    ).toBe("La unidad no puede pasar de 20 caracteres");
  });
});

describe("MovimientoStockSchema", () => {
  const base = { repuesto_id: 4, instante: INSTANTE, motivo: MOTIVO };

  it("un ingreso, con o sin proveedor", () => {
    expect(
      MovimientoStockSchema.safeParse({
        tipo: "ingreso",
        sitio: "catalinas",
        cantidad: 3,
        proveedor_id: null,
        ...base,
      }).success,
    ).toBe(true);
    expect(
      MovimientoStockSchema.safeParse({
        tipo: "ingreso",
        sitio: "catalinas",
        cantidad: 1.5,
        proveedor_id: 2,
        ...base,
      }).success,
    ).toBe(true);
  });

  it("la cantidad tiene que ser positiva", () => {
    const r = MovimientoStockSchema.safeParse({
      tipo: "ingreso",
      sitio: "catalinas",
      cantidad: 0,
      ...base,
    });
    expect(primerError(r)).toBe("La cantidad tiene que ser mayor que cero");
  });

  it("un traslado no va al mismo sitio", () => {
    const r = MovimientoStockSchema.safeParse({
      tipo: "traslado",
      origen: "cifa",
      destino: "cifa",
      cantidad: 1,
      ...base,
    });
    expect(primerError(r)).toBe("El origen y el destino son el mismo sitio");
  });

  it("un ajuste admite contar cero, no un negativo", () => {
    const ajuste = { tipo: "ajuste", sitio: "cifa", ...base };
    expect(
      MovimientoStockSchema.safeParse({ ...ajuste, contado: 0 }).success,
    ).toBe(true);
    expect(
      primerError(MovimientoStockSchema.safeParse({ ...ajuste, contado: -1 })),
    ).toBe("Lo contado no puede ser negativo");
  });

  it("los consumos no se registran desde esta vista", () => {
    expect(
      MovimientoStockSchema.safeParse({
        tipo: "consumo",
        sitio: "cifa",
        cantidad: 1,
        ...base,
      }).success,
    ).toBe(false);
  });

  it("anular pide un motivo", () => {
    expect(AnularStockSchema.safeParse({ motivo: "corto" }).success).toBe(
      false,
    );
    expect(AnularStockSchema.safeParse({ motivo: MOTIVO }).success).toBe(true);
  });
});
