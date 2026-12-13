import { describe, expect, it } from "vitest";
import type { Instrumento, Movimiento } from "@/lib/inventario/models";
import {
  ahoraBuenosAires,
  buenosAiresAIso,
  detalleMovimiento,
  dondeEsta,
  fechaBuenosAires,
  filtrarInstrumentos,
  formatearBuenosAires,
  movimientosPosibles,
  recorridoDelEquipo,
  SIN_ESTADO,
  SIN_UBICAR,
  sitioDelEquipo,
  sitiosActivos,
  textoLimiteDeteccion,
  textoRango,
  ubicadoDesde,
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
    rango_unidad: null,
    limite_deteccion: null,
    limite_deteccion_unidad: null,
    limite_deteccion_fuente: null,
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

  it("la ubicación es solo el sitio, sin el puesto", () => {
    const guardado = eq(7, "X", "Y", "Z", null, null, {
      sitio_code: "cifa",
      sitio_nombre: "Parque Chacabuco",
      sitio_tipo: "cabina",
    });
    expect(sitioDelEquipo(EQUIPOS[0])).toBe("Nombre cifa");
    expect(sitioDelEquipo(EQUIPOS[4])).toBe("Laboratorio");
    expect(sitioDelEquipo(EQUIPOS[3])).toBeNull();
    expect(sitioDelEquipo(EQUIPOS[5])).toBeNull();
    // Un movimiento de V22 no tiene sitio: el de un equipo instalado es la
    // cabina de su estación.
    const nombres = {
      estaciones: [{ station_code: "cifa", station_name: "Parque Chacabuco" }],
    };
    const sinSitio = { ...EQUIPOS[0], sitio_code: null, sitio_nombre: null };
    expect(sitioDelEquipo(sinSitio, nombres)).toBe("Parque Chacabuco");
    expect(sitioDelEquipo(sinSitio)).toBe("cifa");
    expect(sitioDelEquipo({ ...guardado, sitio_nombre: null }, {})).toBe(
      "cifa",
    );
  });

  it("la fecha de la ubicación es la del sitio, no la del puesto", () => {
    const base = {
      sitio_code: "cifa",
      ubicado_desde: "2025-01-01T03:00:00Z",
      station_code: "cifa",
      instalado_desde: "2026-03-01T03:00:00Z",
    };
    expect(ubicadoDesde(base)).toBe("2025-01-01T03:00:00Z");
    // Instalado con un movimiento de V22, sin sitio: en su cabina desde que
    // se instaló.
    expect(ubicadoDesde({ ...base, sitio_code: null })).toBe(
      "2026-03-01T03:00:00Z",
    );
    // En la tabla va solo el día, en hora de Buenos Aires: las 01:00 UTC
    // del 1 de marzo son el 28 de febrero allá.
    expect(fechaBuenosAires("2026-03-01T01:00:00Z")).toBe("28/02/2026");
    // Sin ubicar o dado de baja: sin fecha.
    expect(
      ubicadoDesde({ ...base, sitio_code: null, station_code: null }),
    ).toBeNull();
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

describe("recorridoDelEquipo", () => {
  const base: Movimiento = {
    movimiento_id: 0,
    tipo: "alta",
    instrument_id: 6,
    marca: "THERMO",
    modelo: "48i",
    serie: "1212",
    instante: null,
    origen: null,
    destino: null,
    origen_sitio: null,
    destino_sitio: null,
    estado: null,
    cadencia_seg: 5,
    rango_operativo: 50,
    anula_a: null,
    motivo: "m",
    registrado_por: "a@x",
    registrado_en: "2026-12-01T00:00:00Z",
    procedencia: "portal",
    anulado: false,
    anulable: false,
  };
  const mov = (m: Partial<Movimiento>): Movimiento => ({ ...base, ...m });
  const NOMBRES = {
    estaciones: [{ station_code: "cordoba", station_name: "Córdoba" }],
    sitios: [
      {
        sitio_code: "cordoba",
        nombre: "Córdoba",
        tipo: "cabina",
        activo: true,
      },
      { sitio_code: "cifa", nombre: "CIFA", tipo: "cabina", activo: true },
      {
        sitio_code: "service",
        nombre: "Service",
        tipo: "service",
        activo: true,
      },
    ],
  };
  // Como lo devuelve la API: del más nuevo al más viejo.
  const log = [
    mov({ movimiento_id: 7, tipo: "anulacion", anula_a: 6 }),
    mov({
      movimiento_id: 6,
      tipo: "ubicacion",
      instante: "2026-11-01T12:00:00Z",
      origen_sitio: "cifa",
      destino_sitio: "service",
      anulado: true,
    }),
    mov({
      movimiento_id: 5,
      tipo: "cambio_estado",
      instante: "2026-10-01T18:00:01Z",
      estado: "en_mantenimiento",
    }),
    mov({
      movimiento_id: 4,
      tipo: "retiro",
      instante: "2026-10-01T18:00:00Z",
      origen: { station_code: "cordoba", measurement: "co" },
      origen_sitio: "cordoba",
      destino_sitio: "cifa",
    }),
    mov({
      movimiento_id: 3,
      tipo: "cambio_estado",
      instante: "2026-08-29T03:00:00Z",
      estado: "operativo",
    }),
    mov({
      movimiento_id: 2,
      tipo: "instalacion",
      instante: "2026-08-29T03:00:00Z",
      destino: { station_code: "cordoba", measurement: "co" },
      destino_sitio: "cordoba",
    }),
    mov({ movimiento_id: 1, tipo: "alta", instante: "2026-08-29T03:00:00Z" }),
  ];
  const r = recorridoDelEquipo(log, NOMBRES);

  it("aplica el log en orden y arrastra lo que un movimiento no toca", () => {
    expect(r.get(1)).toEqual({
      lugar: null,
      estado: null,
      cambiaLugar: false,
      cambiaEstado: false,
    });
    expect(r.get(2)).toMatchObject({
      lugar: "Córdoba · CO",
      cambiaLugar: true,
    });
    expect(r.get(3)).toEqual({
      lugar: "Córdoba · CO",
      estado: "operativo",
      cambiaLugar: false,
      cambiaEstado: true,
    });
    // Retirado a una cabina: queda ahí sin medir.
    expect(r.get(4)).toMatchObject({
      lugar: "CIFA (sin medir)",
      estado: "operativo",
      cambiaLugar: true,
      cambiaEstado: false,
    });
    expect(r.get(5)).toMatchObject({
      lugar: "CIFA (sin medir)",
      estado: "en_mantenimiento",
    });
  });

  it("las anulaciones y lo anulado no cuentan ni tienen entrada", () => {
    expect(r.has(6)).toBe(false);
    expect(r.has(7)).toBe(false);
    expect(r.size).toBe(5);
  });

  it("una baja deja al equipo sin lugar y de baja", () => {
    const conBaja = recorridoDelEquipo(
      [
        mov({
          movimiento_id: 8,
          tipo: "baja",
          instante: "2026-12-01T12:00:00Z",
          origen_sitio: "cifa",
          estado: "de_baja",
        }),
        ...log,
      ],
      NOMBRES,
    );
    expect(conBaja.get(8)).toEqual({
      lugar: null,
      estado: "de_baja",
      cambiaLugar: true,
      cambiaEstado: true,
    });
  });
});

describe("textoLimiteDeteccion", () => {
  it("el valor con coma decimal y la unidad como se lee", () => {
    expect(
      textoLimiteDeteccion({
        limite_deteccion: 0.5,
        limite_deteccion_unidad: "ppb",
      }),
    ).toBe("0,5 ppb");
    expect(
      textoLimiteDeteccion({
        limite_deteccion: 4.8,
        limite_deteccion_unidad: "ug/m3",
      }),
    ).toBe("4,8 µg/m³");
  });

  it("null si el modelo no tiene el dato", () => {
    expect(
      textoLimiteDeteccion({
        limite_deteccion: null,
        limite_deteccion_unidad: null,
      }),
    ).toBeNull();
  });
});

describe("textoRango", () => {
  it("el rango con la unidad del parámetro", () => {
    expect(textoRango({ rango_operativo: 50, rango_unidad: "ppm" })).toBe(
      "50 ppm",
    );
    expect(textoRango({ rango_operativo: 20000, rango_unidad: "ppb" })).toBe(
      "20.000 ppb",
    );
  });

  it("sin unidad conocida, solo el número; sin rango, null", () => {
    expect(textoRango({ rango_operativo: 1000, rango_unidad: null })).toBe(
      "1.000",
    );
    expect(
      textoRango({ rango_operativo: null, rango_unidad: "ppb" }),
    ).toBeNull();
  });
});
