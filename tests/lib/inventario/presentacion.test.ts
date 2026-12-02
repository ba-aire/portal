import { describe, expect, it } from "vitest";
import type { Movimiento } from "@/lib/inventario/models";
import {
  ahoraBuenosAires,
  buenosAiresAIso,
  detalleMovimiento,
  formatearBuenosAires,
} from "@/lib/inventario/presentacion";

describe("hora de Buenos Aires", () => {
  it("lee el datetime-local como hora de Buenos Aires, no del navegador", () => {
    expect(buenosAiresAIso("2026-10-01T15:00")).toBe(
      "2026-10-01T15:00:00-03:00",
    );
    expect(
      new Date(buenosAiresAIso("2026-10-01T15:00") ?? "").toISOString(),
    ).toBe("2026-10-01T18:00:00.000Z");
  });

  it("vacío o mal formado es null", () => {
    expect(buenosAiresAIso("")).toBeNull();
    expect(buenosAiresAIso("2026-10-01")).toBeNull();
    expect(buenosAiresAIso("2026-13-01T15:00")).toBeNull();
  });

  it("muestra en hora de Buenos Aires", () => {
    expect(formatearBuenosAires("2026-10-01T18:00:00Z")).toBe(
      "01/10/2026, 15:00",
    );
  });

  it("el ahora es el reloj de Buenos Aires", () => {
    expect(ahoraBuenosAires(new Date("2026-10-02T02:30:00Z"))).toBe(
      "2026-10-01T23:30",
    );
  });
});

describe("detalleMovimiento", () => {
  const M: Movimiento = {
    movimiento_id: 36,
    tipo: "mudanza",
    instrument_id: 14,
    marca: "THERMO",
    modelo: "42i",
    serie: "CM23067047",
    instante: "2026-10-01T18:00:00Z",
    origen: { station_code: "cordoba", measurement: "nox" },
    destino: { station_code: "catalinas", measurement: "nox" },
    cadencia_seg: null,
    rango_operativo: null,
    anula_a: null,
    motivo: "m",
    registrado_por: "a@x",
    registrado_en: "2026-10-01T18:00:00Z",
    procedencia: "portal",
    anulado: false,
    anulable: true,
  };
  const ESTACIONES = [
    { station_code: "cordoba", station_name: "Córdoba" },
    { station_code: "catalinas", station_name: "La Boca" },
  ];

  it("una mudanza dice de dónde a dónde", () => {
    expect(detalleMovimiento(M, ESTACIONES)).toBe(
      "Córdoba · NOx → La Boca · NOx",
    );
  });

  it("un alta dice su configuración", () => {
    expect(
      detalleMovimiento(
        { ...M, tipo: "alta", cadencia_seg: 5, rango_operativo: 1000 },
        ESTACIONES,
      ),
    ).toBe("cadencia 5 s, rango 1000");
  });

  it("una anulación dice a cuál anula", () => {
    expect(detalleMovimiento({ ...M, tipo: "anulacion", anula_a: 35 })).toBe(
      "anula el #35",
    );
  });
});
