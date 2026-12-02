import { describe, expect, it } from "vitest";
import type { Instrumento, Movimiento } from "@/lib/inventario/models";
import {
  agruparPorUbicacion,
  ahoraBuenosAires,
  buenosAiresAIso,
  detalleMovimiento,
  filtrarInstrumentos,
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

describe("vistas del inventario", () => {
  const eq = (
    id: number,
    marca: string,
    modelo: string,
    serie: string,
    station_code: string | null = null,
    measurement: string | null = null,
  ): Instrumento => ({
    instrument_id: id,
    marca,
    modelo,
    serie,
    station_code,
    station_name: station_code ? `Nombre ${station_code}` : null,
    measurement,
    instalado_desde: station_code ? "2026-10-01T18:00:00.000Z" : null,
    cadencia_seg: 5,
    rango_operativo: null,
    ultimo_movimiento_id: id * 10,
  });
  const EQUIPOS = [
    eq(1, "THERMO", "42i", "CM-1", "cifa", "nox"),
    eq(2, "THERMO", "48i", "CM-2", "cifa", "co"),
    eq(3, "ECOTECH", "Serinus 10", "S10-9", "cordoba", "o3"),
    eq(4, "MET ONE", "BAM 1020", "B-77"),
  ];
  const ESTACIONES = [
    { station_code: "cordoba", station_name: "Córdoba" },
    { station_code: "cifa", station_name: "CIFA" },
    { station_code: "catalinas", station_name: "La Boca" },
  ];

  it("filtra por texto en marca, modelo y serie, sin tildes ni mayúsculas, todas las palabras", () => {
    const ids = (f: Parameters<typeof filtrarInstrumentos>[1]) =>
      filtrarInstrumentos(EQUIPOS, f).map((i) => i.instrument_id);
    expect(ids({ texto: "thermo" })).toEqual([1, 2]);
    expect(ids({ texto: "thermo 48" })).toEqual([2]);
    expect(ids({ texto: "  b-77 " })).toEqual([4]);
    expect(ids({ texto: "sérinus" })).toEqual([3]);
    expect(ids({ texto: "" })).toEqual([1, 2, 3, 4]);
  });

  it("filtra por estado, estación y modelo", () => {
    const ids = (f: Parameters<typeof filtrarInstrumentos>[1]) =>
      filtrarInstrumentos(EQUIPOS, f).map((i) => i.instrument_id);
    expect(ids({ estado: "instalados" })).toEqual([1, 2, 3]);
    expect(ids({ estado: "sin_instalar" })).toEqual([4]);
    expect(ids({ estacion: "cifa" })).toEqual([1, 2]);
    expect(ids({ modelo: "THERMO|42i" })).toEqual([1]);
    expect(ids({ estacion: "cifa", estado: "sin_instalar" })).toEqual([]);
  });

  it("agrupa por cabina en el orden del catálogo, con las vacías, y lo de afuera al final", () => {
    const g = agruparPorUbicacion(EQUIPOS, ESTACIONES);
    expect(g.map((x) => [x.station_code, x.instrumentos.length])).toEqual([
      ["cordoba", 1],
      ["cifa", 2],
      ["catalinas", 0],
      [null, 1],
    ]);
    // Dentro de la cabina, por equipo: co antes que nox.
    expect(g[1].instrumentos.map((i) => i.measurement)).toEqual(["co", "nox"]);
    expect(g[3].nombre).toBe("Fuera de cabina");
  });

  it("una estación que no está en el catálogo no se esconde", () => {
    const g = agruparPorUbicacion(
      [eq(9, "X", "Y", "Z", "nueva", "so2")],
      ESTACIONES,
    );
    expect(g.find((x) => x.station_code === "nueva")?.nombre).toBe(
      "Nombre nueva",
    );
  });
});
