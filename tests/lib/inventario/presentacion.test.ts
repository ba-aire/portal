import { describe, expect, it } from "vitest";
import type { Instrumento, Movimiento } from "@/lib/inventario/models";
import {
  ahoraBuenosAires,
  buenosAiresAIso,
  detalleMovimiento,
  dondeEsta,
  filtrarInstrumentos,
  formatearBuenosAires,
  movimientosPosibles,
  SIN_ESTADO,
  SIN_UBICAR,
  sitiosActivos,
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
    origen_sitio: "cordoba",
    destino_sitio: "catalinas",
    estado: null,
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
  const NOMBRES = {
    estaciones: [
      { station_code: "cordoba", station_name: "Córdoba" },
      { station_code: "catalinas", station_name: "La Boca" },
    ],
    sitios: [
      {
        sitio_code: "cordoba",
        nombre: "Córdoba",
        tipo: "cabina",
        activo: true,
      },
      {
        sitio_code: "catalinas",
        nombre: "La Boca",
        tipo: "cabina",
        activo: true,
      },
      {
        sitio_code: "laboratorio",
        nombre: "Laboratorio",
        tipo: "laboratorio",
        activo: false,
      },
      {
        sitio_code: "deposito",
        nombre: "Depósito",
        tipo: "deposito",
        activo: false,
      },
    ],
    estados: [
      {
        estado: "en_mantenimiento",
        nombre: "En mantenimiento",
        descripcion: "",
        final: false,
      },
    ],
  };

  it("una mudanza dice de dónde a dónde", () => {
    expect(detalleMovimiento(M, NOMBRES)).toBe("Córdoba · NOx → La Boca · NOx");
  });

  it("un alta dice su configuración", () => {
    expect(
      detalleMovimiento(
        { ...M, tipo: "alta", cadencia_seg: 5, rango_operativo: 1000 },
        NOMBRES,
      ),
    ).toBe("cadencia 5 s, rango 1000");
  });

  it("un retiro dice de dónde sale y a qué sitio va", () => {
    const retiro = {
      ...M,
      tipo: "retiro" as const,
      origen: M.origen,
      destino: null,
      destino_sitio: "laboratorio",
    };
    expect(detalleMovimiento(retiro, NOMBRES)).toBe(
      "de Córdoba · NOx, a Laboratorio",
    );
    // Retirado del puesto pero queda en la cabina.
    expect(
      detalleMovimiento({ ...retiro, destino_sitio: "cordoba" }, NOMBRES),
    ).toBe("de Córdoba · NOx, queda en la cabina, sin medir");
    // Un retiro de antes de V23 no dijo a dónde fue.
    expect(
      detalleMovimiento(
        { ...retiro, origen_sitio: null, destino_sitio: null },
        NOMBRES,
      ),
    ).toBe("de Córdoba · NOx, sin destino registrado");
  });

  it("un traslado, un cambio de estado y una baja", () => {
    const sinPuesto = { ...M, origen: null, destino: null };
    expect(
      detalleMovimiento(
        {
          ...sinPuesto,
          tipo: "ubicacion",
          origen_sitio: "laboratorio",
          destino_sitio: "deposito",
        },
        NOMBRES,
      ),
    ).toBe("Laboratorio → Depósito");
    expect(
      detalleMovimiento(
        {
          ...sinPuesto,
          tipo: "ubicacion",
          origen_sitio: null,
          destino_sitio: "deposito",
        },
        NOMBRES,
      ),
    ).toBe("a Depósito");
    expect(
      detalleMovimiento(
        { ...sinPuesto, tipo: "cambio_estado", estado: "en_mantenimiento" },
        NOMBRES,
      ),
    ).toBe("a En mantenimiento");
    expect(
      detalleMovimiento(
        {
          ...sinPuesto,
          tipo: "baja",
          origen_sitio: "deposito",
          destino_sitio: null,
        },
        NOMBRES,
      ),
    ).toBe("estaba en Depósito");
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
    otros: Partial<Instrumento> = {},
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
    clase: "analizador",
    mide: true,
    sitio_code: station_code,
    sitio_nombre: station_code ? `Nombre ${station_code}` : null,
    sitio_tipo: station_code ? "cabina" : null,
    ubicado_desde: station_code ? "2026-09-01T18:00:00.000Z" : null,
    estado: station_code ? "operativo" : null,
    estado_desde: station_code ? "2026-09-01T18:00:00.000Z" : null,
    ...otros,
  });
  const EQUIPOS = [
    eq(1, "THERMO", "42i", "CM-1", "cifa", "nox"),
    eq(2, "THERMO", "48i", "CM-2", "cifa", "co"),
    eq(3, "ECOTECH", "Serinus 10", "S10-9", "cordoba", "o3"),
    eq(4, "MET ONE", "BAM 1020", "B-77"),
    eq(5, "TELEDYNE", "T700", "T-5", null, null, {
      clase: "calibrador",
      mide: false,
      sitio_code: "laboratorio",
      sitio_nombre: "Laboratorio",
      sitio_tipo: "laboratorio",
      estado: "en_mantenimiento",
    }),
    eq(6, "THERMO", "49i", "CM-6", null, null, {
      sitio_code: null,
      estado: "de_baja",
    }),
  ];
  const ids = (f: Parameters<typeof filtrarInstrumentos>[1]) =>
    filtrarInstrumentos(EQUIPOS, f).map((i) => i.instrument_id);

  it("filtra por texto en marca, modelo y serie, sin tildes ni mayúsculas, todas las palabras", () => {
    expect(ids({ texto: "thermo" })).toEqual([1, 2, 6]);
    expect(ids({ texto: "thermo 48" })).toEqual([2]);
    expect(ids({ texto: "  b-77 " })).toEqual([4]);
    expect(ids({ texto: "sérinus" })).toEqual([3]);
    expect(ids({ texto: "" })).toEqual([1, 2, 3, 4, 5, 6]);
  });

  it("filtra por sitio (mida o no) o sin ubicar, y por modelo", () => {
    expect(ids({ ubicacion: "cifa" })).toEqual([1, 2]);
    expect(ids({ ubicacion: "laboratorio" })).toEqual([5]);
    // El 6 está de baja: tampoco tiene sitio, pero no es "sin ubicar".
    expect(ids({ ubicacion: SIN_UBICAR })).toEqual([4]);
    expect(ids({ ubicacion: null })).toEqual([1, 2, 3, 4, 5, 6]);
    expect(ids({ modelo: "THERMO|42i" })).toEqual([1]);
    expect(ids({ ubicacion: SIN_UBICAR, modelo: "THERMO|42i" })).toEqual([]);
  });

  it("sin filtro de estado («Todos») se ven todos, también las bajas", () => {
    expect(ids({ estado: null })).toEqual([1, 2, 3, 4, 5, 6]);
    expect(ids({ estado: "de_baja" })).toEqual([6]);
    expect(ids({ estado: "en_mantenimiento" })).toEqual([5]);
    expect(ids({ estado: SIN_ESTADO })).toEqual([4]);
  });

  it("filtra por clase", () => {
    expect(ids({ clase: "calibrador" })).toEqual([5]);
    expect(ids({ clase: "analizador" })).toEqual([1, 2, 3, 4, 6]);
  });

  it("dónde está: el puesto si mide, si no el sitio", () => {
    const nombres = {
      estaciones: [{ station_code: "cifa", station_name: "Parque Chacabuco" }],
    };
    expect(dondeEsta(EQUIPOS[0], nombres)).toBe("Parque Chacabuco · NOx");
    expect(dondeEsta(EQUIPOS[4])).toBe("Laboratorio");
    expect(dondeEsta(EQUIPOS[3])).toBeNull();
    expect(
      dondeEsta(
        eq(7, "X", "Y", "Z", null, null, {
          sitio_code: "cifa",
          sitio_nombre: "Parque Chacabuco",
          sitio_tipo: "cabina",
        }),
      ),
    ).toBe("Parque Chacabuco (sin medir)");
  });

  it("qué movimientos admite cada equipo", () => {
    expect(movimientosPosibles(EQUIPOS[0])).toEqual(["mudanza", "retiro"]);
    expect(movimientosPosibles(EQUIPOS[3])).toEqual([
      "instalacion",
      "ubicacion",
    ]);
    // Un calibrador no mide: no se instala en un puesto, solo se traslada.
    expect(movimientosPosibles(EQUIPOS[4])).toEqual(["ubicacion"]);
    expect(movimientosPosibles(EQUIPOS[5])).toEqual([]);
  });
});

describe("sitiosActivos", () => {
  it("ofrece solo los sitios activos, sin el sitio donde ya está", () => {
    const sitios = [
      {
        sitio_code: "cordoba",
        nombre: "Córdoba",
        tipo: "cabina",
        activo: true,
      },
      { sitio_code: "cifa", nombre: "CIFA", tipo: "cabina", activo: true },
      {
        sitio_code: "deposito",
        nombre: "Depósito",
        tipo: "deposito",
        activo: false,
      },
    ];
    const codigos = (salvo?: string) =>
      sitiosActivos(sitios, salvo).map((s) => s.sitio_code);
    // El depósito y el laboratorio quedaron inactivos (data V27): la historia
    // los nombra, pero no se ofrecen como destino ni en el filtro.
    expect(codigos()).toEqual(["cordoba", "cifa"]);
    expect(codigos("cordoba")).toEqual(["cifa"]);
  });
});
