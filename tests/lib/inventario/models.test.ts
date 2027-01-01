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
  instante: "2026-10-01T15:00:00-03:00",
  motivo: "Llega de fábrica",
};

describe("AltaSchema", () => {
  it("acepta un alta sin cadencia: la base toma la del modelo", () => {
    expect(AltaSchema.safeParse(ALTA).success).toBe(true);
  });

  it("una cadencia en el pedido se ignora: el usuario no la elige", () => {
    const r = AltaSchema.safeParse({ ...ALTA, cadencia_seg: 1 });
    expect(r.success && "cadencia_seg" in r.data).toBe(false);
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

  const CAMBIO = { ...BASE, tipo: "cambio_estado", sitio: "cifa" };
  const valido = (p: Record<string, unknown>) =>
    MovimientoSchema.safeParse(p).success;

  it("midiendo y a prueba piden estación y contaminante", () => {
    expect(valido({ ...CAMBIO, estado: "midiendo" })).toBe(false);
    expect(valido({ ...CAMBIO, estado: "midiendo", measurement: "o3" })).toBe(
      true,
    );
    expect(valido({ ...CAMBIO, estado: "en_prueba", measurement: "o3" })).toBe(
      true,
    );
    const { sitio: _, ...sinSitio } = CAMBIO;
    expect(valido({ ...sinSitio, estado: "midiendo", measurement: "o3" })).toBe(
      false,
    );
  });

  it("en uso, fuera de servicio y en mantenimiento, solo el sitio", () => {
    for (const estado of ["en_uso", "fuera_de_servicio"]) {
      expect(valido({ ...CAMBIO, estado })).toBe(true);
      expect(valido({ ...CAMBIO, estado, measurement: "o3" })).toBe(false);
    }
    expect(
      valido({ ...CAMBIO, estado: "en_mantenimiento", sitio: "laboratorio" }),
    ).toBe(true);
    // Que el sitio corresponda al estado lo valida la base.
  });

  it("el proveedor de mantenimiento va solo con mantenimiento (data V32)", () => {
    const service = {
      ...CAMBIO,
      estado: "en_mantenimiento",
      sitio: "service_externo",
    };
    expect(valido({ ...service, proveedor_id: 4 })).toBe(true);
    // Que el service lo exija y que provea mantenimiento lo valida la base.
    expect(valido(service)).toBe(true);
    expect(
      valido({ ...CAMBIO, estado: "fuera_de_servicio", proveedor_id: 4 }),
    ).toBe(false);
    const entra = { ...CAMBIO, estado: "midiendo", measurement: "nox" };
    expect(
      valido({
        ...entra,
        saliente: {
          estado: "en_mantenimiento",
          sitio: "service_externo",
          proveedor_id: 4,
        },
      }),
    ).toBe(true);
    expect(
      valido({
        ...entra,
        saliente: { estado: "en_prueba", proveedor_id: 4 },
      }),
    ).toBe(false);
  });

  it("un mantenimiento hecho en el lugar acompaña al cambio de estado (BAIRE-190)", () => {
    const hecho = {
      tipo: "correctivo",
      inicio: BASE.instante,
      terminado: true,
      descripcion: "Cambio de la lámpara UV",
    };
    const mide = { ...CAMBIO, estado: "midiendo", measurement: "o3" };
    expect(valido({ ...mide, hecho })).toBe(true);
    expect(valido({ ...CAMBIO, estado: "fuera_de_servicio", hecho })).toBe(
      true,
    );
    // La salida abre el suyo; y un movimiento va con uno solo.
    expect(
      valido({
        ...CAMBIO,
        estado: "en_mantenimiento",
        sitio: "laboratorio",
        hecho,
      }),
    ).toBe(false);
    const cierre = { mantenimiento_id: 9, trabajo: "Cambio de la lámpara" };
    expect(valido({ ...mide, cierre })).toBe(true);
    expect(valido({ ...mide, cierre, hecho })).toBe(false);
    // El fin es el instante del movimiento.
    expect(
      valido({ ...mide, hecho: { ...hecho, inicio: "2099-01-01T00:00:00Z" } }),
    ).toBe(false);
    // Hecho en el lugar, un repuesto se usa: no se lleva.
    const linea = { repuesto_id: 1, cantidad: 1, sitio: "cifa" };
    expect(
      valido({
        ...mide,
        hecho: { ...hecho, repuestos: [{ ...linea, accion: "consumo" }] },
      }),
    ).toBe(true);
    expect(
      valido({
        ...mide,
        hecho: { ...hecho, repuestos: [{ ...linea, accion: "llevar" }] },
      }),
    ).toBe(false);
  });

  it("una bomba que se monta también cierra su mantenimiento", () => {
    const monta = { ...BASE, tipo: "montar_bomba", equipo_id: 5 };
    const cierre = { mantenimiento_id: 9, trabajo: "Cambio de diafragma" };
    const r = MovimientoSchema.safeParse({ ...monta, cierre });
    expect(
      r.success && r.data.tipo === "montar_bomba" && r.data.cierre,
    ).toMatchObject({ mantenimiento_id: 9 });
  });

  it("un recambio dice a qué estado pasa el que sale, y a dónde si va a mantenimiento", () => {
    const entra = { ...CAMBIO, estado: "midiendo", measurement: "nox" };
    expect(valido({ ...entra, saliente: { estado: "en_prueba" } })).toBe(true);
    expect(
      valido({
        ...entra,
        saliente: { estado: "fuera_de_servicio", sitio: null },
      }),
    ).toBe(true);
    expect(valido({ ...entra, saliente: { estado: "en_mantenimiento" } })).toBe(
      false,
    );
    expect(
      valido({
        ...entra,
        saliente: { estado: "en_mantenimiento", sitio: "service_externo" },
      }),
    ).toBe(true);
    // El que sale a prueba queda en la misma cabina: no lleva sitio.
    expect(
      valido({ ...entra, saliente: { estado: "en_prueba", sitio: "cifa" } }),
    ).toBe(false);
    // Solo saca a otro el que pasa a medir; y el que sale no pasa a medir.
    expect(
      valido({
        ...CAMBIO,
        estado: "en_prueba",
        measurement: "nox",
        saliente: { estado: "fuera_de_servicio" },
      }),
    ).toBe(false);
    expect(valido({ ...entra, saliente: { estado: "midiendo" } })).toBe(false);
  });

  it("la baja no pide más que instante y motivo", () => {
    expect(valido({ ...BASE, tipo: "baja" })).toBe(true);
  });

  it("de baja no se llega cambiando el estado: es su propio movimiento", () => {
    const r = MovimientoSchema.safeParse({ ...CAMBIO, estado: "de_baja" });
    expect(r.success).toBe(false);
    expect(r.error?.issues[0].message).toContain("Dar de baja");
    // Tampoco a operativo: ya no se declara (data V32).
    expect(valido({ ...CAMBIO, estado: "operativo" })).toBe(false);
  });

  it("no hay otros tipos: instalar, mudar, retirar y trasladar son cambios de estado", () => {
    for (const tipo of [
      "alta",
      "anulacion",
      "instalacion",
      "mudanza",
      "retiro",
      "ubicacion",
    ]) {
      expect(
        valido({
          ...BASE,
          tipo,
          sitio: "cifa",
          destino: { station_code: "cifa", measurement: "o3" },
        }),
      ).toBe(false);
    }
  });

  it("los códigos de lugar son códigos, no texto libre", () => {
    expect(
      valido({
        ...CAMBIO,
        estado: "midiendo",
        measurement: "o3",
        sitio: "cifa'; drop",
      }),
    ).toBe(false);
    expect(
      valido({ ...CAMBIO, estado: "midiendo", measurement: "o3; drop" }),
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
