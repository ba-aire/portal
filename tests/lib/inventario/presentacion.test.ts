import { describe, expect, it } from "vitest";
import type { Instrumento, Movimiento } from "@/lib/inventario/models";
import {
  ahoraBuenosAires,
  buenosAiresAIso,
  contaminanteInicial,
  contaminantesDelEquipo,
  detalleMovimiento,
  estadosPosibles,
  fechaBuenosAires,
  filtrarInstrumentos,
  formatearBuenosAires,
  nombrePuesto,
  ocupanteDelPuesto,
  opcionesUbicacion,
  proveedorDelEquipo,
  recorridoDelEquipo,
  SIN_ESTADO,
  SIN_UBICAR,
  sitioDelEquipo,
  sitiosActivos,
  sitiosParaEstado,
  textoEstado,
  textoLimiteDeteccion,
  textoRango,
  ubicadoDesde,
  valorUbicacion,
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
    origen: { station_code: "cordoba", measurement: "nox", rol: "publica" },
    destino: { station_code: "catalinas", measurement: "nox", rol: "publica" },
    origen_sitio: "cordoba",
    destino_sitio: "catalinas",
    estado: null,
    estado_resultante: "midiendo",
    proveedor_id: null,
    proveedor: null,
    provocado_por: null,
    origen_montado_en: null,
    destino_montado_en: null,
    abre_mantenimiento_id: null,
    cierra_mantenimiento_id: null,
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
        station_code: "cordoba",
      },
      {
        sitio_code: "catalinas",
        nombre: "La Boca",
        tipo: "cabina",
        activo: true,
        station_code: "catalinas",
      },
      {
        sitio_code: "laboratorio",
        nombre: "Laboratorio",
        tipo: "laboratorio",
        activo: true,
        station_code: null,
      },
      {
        sitio_code: "deposito",
        nombre: "Depósito",
        tipo: "deposito",
        activo: false,
        station_code: null,
      },
    ],
    estados: [
      {
        estado: "en_mantenimiento",
        nombre: "En mantenimiento",
        descripcion: "",
        final: false,
        deducido: true,
      },
      {
        estado: "operativo",
        nombre: "Operativo",
        descripcion: "",
        final: false,
        deducido: false,
      },
    ],
  };

  it("una mudanza dice de dónde a dónde", () => {
    expect(detalleMovimiento(M, NOMBRES)).toBe("Córdoba · NOx → La Boca · NOx");
  });

  it("el puesto dice su rol: publica, a prueba o en uso (data V32)", () => {
    expect(
      detalleMovimiento(
        {
          ...M,
          destino: {
            station_code: "catalinas",
            measurement: "nox",
            rol: "prueba",
          },
        },
        NOMBRES,
      ),
    ).toBe("Córdoba · NOx → La Boca · NOx, a prueba");
    expect(
      detalleMovimiento(
        {
          ...M,
          tipo: "instalacion",
          origen: null,
          destino: { station_code: "catalinas", measurement: null, rol: "uso" },
        },
        NOMBRES,
      ),
    ).toBe("en La Boca, en uso");
    expect(
      nombrePuesto({ station_code: "x", measurement: "o3", rol: "publica" }),
    ).toBe("x · O3");
  });

  it("el que sale en un recambio dice qué movimiento lo sacó", () => {
    expect(
      detalleMovimiento(
        {
          ...M,
          destino: {
            station_code: "cordoba",
            measurement: "nox",
            rol: "prueba",
          },
          provocado_por: 40,
        },
        NOMBRES,
      ),
    ).toBe("Córdoba · NOx → Córdoba · NOx, a prueba, por el recambio #40");
    expect(
      detalleMovimiento(
        {
          ...M,
          tipo: "retiro",
          destino: null,
          destino_sitio: "laboratorio",
          provocado_por: 40,
        },
        NOMBRES,
      ),
    ).toBe("de Córdoba · NOx, a Laboratorio, por el recambio #40");
  });

  it("un alta dice su rango, no su cadencia", () => {
    expect(
      detalleMovimiento(
        { ...M, tipo: "alta", cadencia_seg: 5, rango_operativo: 1000 },
        NOMBRES,
      ),
    ).toBe("rango 1000");
    expect(
      detalleMovimiento(
        { ...M, tipo: "alta", cadencia_seg: 5, rango_operativo: null },
        NOMBRES,
      ),
    ).toBe("");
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
    ).toBe("de Córdoba · NOx, queda en la estación, sin puesto");
    // Un retiro de antes de V23 no dijo a dónde fue.
    expect(
      detalleMovimiento(
        { ...retiro, origen_sitio: null, destino_sitio: null },
        NOMBRES,
      ),
    ).toBe("de Córdoba · NOx, sin destino registrado");
  });

  it("un traslado, un cambio de estado de antes de V32 y una baja", () => {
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
        { ...sinPuesto, tipo: "cambio_estado", estado: "operativo" },
        NOMBRES,
      ),
    ).toBe("declarado Operativo");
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

  it("en mantenimiento dice con qué proveedor quedó (data V32)", () => {
    const conSur = { proveedor_id: 3, proveedor: "Service Sur" };
    expect(
      detalleMovimiento(
        {
          ...M,
          ...conSur,
          tipo: "retiro",
          destino: null,
          destino_sitio: "laboratorio",
        },
        NOMBRES,
      ),
    ).toBe("de Córdoba · NOx, a Laboratorio, con Service Sur");
    const sinPuesto = { ...M, ...conSur, origen: null, destino: null };
    expect(
      detalleMovimiento(
        {
          ...sinPuesto,
          tipo: "ubicacion",
          origen_sitio: "deposito",
          destino_sitio: "laboratorio",
        },
        NOMBRES,
      ),
    ).toBe("Depósito → Laboratorio, con Service Sur");
    // El mismo sitio: solo cambió el proveedor.
    expect(
      detalleMovimiento(
        {
          ...sinPuesto,
          tipo: "ubicacion",
          origen_sitio: "laboratorio",
          destino_sitio: "laboratorio",
        },
        NOMBRES,
      ),
    ).toBe("en Laboratorio, ahora con Service Sur");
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
    rol: station_code ? "publica" : null,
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
    estado: station_code ? "midiendo" : null,
    estado_desde: station_code ? "2026-09-01T18:00:00.000Z" : null,
    proveedor_id: null,
    proveedor: null,
    movimiento_vigente_id: null,
    montado_en_id: null,
    montado_en: null,
    bomba_id: null,
    bomba: null,
    mantenimiento_abierto_id: null,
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
    eq(7, "THERMO", "43i", "CM-7", null, null, {
      sitio_code: "service_externo",
      sitio_nombre: "Service externo",
      sitio_tipo: "service_externo",
      estado: "en_mantenimiento",
      proveedor_id: 9,
      proveedor: "Service Sur",
    }),
  ];
  const ids = (f: Parameters<typeof filtrarInstrumentos>[1]) =>
    filtrarInstrumentos(EQUIPOS, f).map((i) => i.instrument_id);

  it("filtra por texto en marca, modelo y serie, sin tildes ni mayúsculas, todas las palabras", () => {
    expect(ids({ texto: "thermo" })).toEqual([1, 2, 6, 7]);
    expect(ids({ texto: "thermo 48" })).toEqual([2]);
    expect(ids({ texto: "  b-77 " })).toEqual([4]);
    expect(ids({ texto: "sérinus" })).toEqual([3]);
    expect(ids({ texto: "" })).toEqual([1, 2, 3, 4, 5, 6, 7]);
  });

  it("filtra por sitio (mida o no) o sin ubicar, y por modelo", () => {
    expect(ids({ ubicacion: "cifa" })).toEqual([1, 2]);
    expect(ids({ ubicacion: "laboratorio" })).toEqual([5]);
    // El 6 está de baja: tampoco tiene sitio, pero no es "sin ubicar".
    expect(ids({ ubicacion: SIN_UBICAR })).toEqual([4]);
    expect(ids({ ubicacion: null })).toEqual([1, 2, 3, 4, 5, 6, 7]);
    expect(ids({ modelo: "THERMO|42i" })).toEqual([1]);
    expect(ids({ ubicacion: SIN_UBICAR, modelo: "THERMO|42i" })).toEqual([]);
  });

  it("filtra por el proveedor de mantenimiento, dentro de su sitio", () => {
    expect(ids({ ubicacion: "service_externo" })).toEqual([7]);
    expect(ids({ ubicacion: valorUbicacion("service_externo", 9) })).toEqual([
      7,
    ]);
    expect(ids({ ubicacion: valorUbicacion("service_externo", 8) })).toEqual(
      [],
    );
    expect(ids({ ubicacion: valorUbicacion("laboratorio", 9) })).toEqual([]);
  });

  it("las ubicaciones del filtro: cada sitio y, debajo, sus proveedores", () => {
    const sitio = (sitio_code: string, nombre: string, tipo: string) => ({
      sitio_code,
      nombre,
      tipo,
      activo: true,
      station_code: tipo === "cabina" ? sitio_code : null,
    });
    const sitios = [
      sitio("cifa", "CIFA", "cabina"),
      sitio("laboratorio", "Laboratorio CIFA", "laboratorio"),
      sitio("service_externo", "Service externo", "service_externo"),
    ];
    const otro = eq(8, "THERMO", "42i", "CM-8", null, null, {
      ...EQUIPOS[6],
      instrument_id: 8,
      proveedor_id: 4,
      proveedor: "Analitica Norte",
    });
    // Uno que ya no está en mantenimiento no suma su proveedor viejo.
    const volvio = { ...otro, instrument_id: 9, estado: "fuera_de_servicio" };
    expect(opcionesUbicacion(sitios, [...EQUIPOS, otro, volvio])).toEqual([
      { valor: "cifa", texto: "Estación CIFA" },
      { valor: "laboratorio", texto: "Laboratorio CIFA" },
      { valor: "service_externo", texto: "Service externo" },
      {
        valor: "service_externo|4",
        texto: "Service externo · Analitica Norte",
      },
      { valor: "service_externo|9", texto: "Service externo · Service Sur" },
      { valor: SIN_UBICAR, texto: "Sin ubicar" },
    ]);
  });

  it("el proveedor se muestra solo en mantenimiento", () => {
    expect(proveedorDelEquipo(EQUIPOS[6])).toBe("Service Sur");
    expect(
      proveedorDelEquipo({ ...EQUIPOS[6], estado: "fuera_de_servicio" }),
    ).toBeNull();
  });

  it("filtra por marca, y el modelo dentro de la marca", () => {
    expect(ids({ marca: "THERMO" })).toEqual([1, 2, 6, 7]);
    expect(ids({ marca: "THERMO", modelo: "THERMO|48i" })).toEqual([2]);
    expect(ids({ marca: "THERMO", ubicacion: "cifa" })).toEqual([1, 2]);
  });

  it("sin filtro de estado («Todos») se ven todos, también las bajas", () => {
    expect(ids({ estado: null })).toEqual([1, 2, 3, 4, 5, 6, 7]);
    expect(ids({ estado: "de_baja" })).toEqual([6]);
    expect(ids({ estado: "en_mantenimiento" })).toEqual([5, 7]);
    expect(ids({ estado: SIN_ESTADO })).toEqual([4]);
  });

  it("filtra por clase", () => {
    expect(ids({ clase: "calibrador" })).toEqual([5]);
    expect(ids({ clase: "analizador" })).toEqual([1, 2, 3, 4, 6, 7]);
  });

  it("el estado se lee con su contaminante: «Midiendo NOx», «A prueba (O3)»", () => {
    const nombres = {
      estados: [
        {
          estado: "midiendo",
          nombre: "Midiendo",
          descripcion: "",
          final: false,
          deducido: true,
        },
        {
          estado: "en_prueba",
          nombre: "A prueba",
          descripcion: "",
          final: false,
          deducido: true,
        },
        {
          estado: "en_uso",
          nombre: "En uso",
          descripcion: "",
          final: false,
          deducido: true,
        },
      ],
    };
    // Solo el nombre del estado: el contaminante lo dice el modelo y el
    // puesto, no el estado.
    expect(textoEstado(EQUIPOS[0], nombres)).toBe("Midiendo");
    expect(textoEstado({ estado: "en_prueba" }, nombres)).toBe("A prueba");
    expect(textoEstado({ estado: "en_uso" }, nombres)).toBe("En uso");
    expect(textoEstado(EQUIPOS[4])).toBe("en_mantenimiento");
    expect(textoEstado(EQUIPOS[3])).toBeNull();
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

  it("a qué estados puede pasar cada equipo, según su clase", () => {
    const todos = ["fuera_de_servicio", "en_mantenimiento"];
    expect(estadosPosibles(EQUIPOS[0])).toEqual([
      "midiendo",
      "en_prueba",
      ...todos,
    ]);
    // Un calibrador no mide: en una cabina está en uso.
    expect(estadosPosibles(EQUIPOS[4])).toEqual(["en_uso", ...todos]);
    expect(estadosPosibles(EQUIPOS[5])).toEqual([]);
  });

  it("quién mide en un puesto: solo el que publica, sin contar al que entra", () => {
    const aPrueba = eq(8, "X", "Y", "Z", "cifa", "nox", { rol: "prueba" });
    const lista = [aPrueba, ...EQUIPOS];
    expect(ocupanteDelPuesto(lista, "cifa", "nox", 99)?.instrument_id).toBe(1);
    expect(ocupanteDelPuesto(lista, "cifa", "nox", 1)).toBeNull();
    expect(ocupanteDelPuesto(lista, "cifa", "o3", 99)).toBeNull();
    expect(ocupanteDelPuesto(lista, null, "nox", 99)).toBeNull();
  });
});

describe("contaminantesDelEquipo", () => {
  const catalogo = {
    measurements: ["co", "meteo", "nox", "o3", "pm10", "pm25", "so2"],
    modelos: [
      {
        model_id: 1,
        marca: "THERMO",
        modelo: "48i",
        clase: "analizador",
        measurements: ["co"],
      },
      {
        model_id: 2,
        marca: "METONE",
        modelo: "BAM1020",
        clase: "analizador",
        measurements: ["pm10", "pm25"],
      },
      {
        model_id: 3,
        marca: "THERMO",
        modelo: "F64C14",
        clase: "analizador",
        measurements: null,
      },
    ],
  };

  it("lo que mide su modelo; todos si nadie lo relevó", () => {
    expect(
      contaminantesDelEquipo({ marca: "THERMO", modelo: "48i" }, catalogo),
    ).toEqual(["co"]);
    expect(
      contaminantesDelEquipo({ marca: "METONE", modelo: "BAM1020" }, catalogo),
    ).toEqual(["pm10", "pm25"]);
    expect(
      contaminantesDelEquipo({ marca: "THERMO", modelo: "F64C14" }, catalogo),
    ).toEqual(catalogo.measurements);
  });

  it("arranca en el de su puesto, o en el único que mide", () => {
    expect(contaminanteInicial("pm25", ["pm10", "pm25"])).toBe("pm25");
    expect(contaminanteInicial(null, ["co"])).toBe("co");
    // Un puesto viejo que el modelo no admite: el único que mide.
    expect(contaminanteInicial("pm10", ["co"])).toBe("co");
    // Varios y ninguno elegido: que elija.
    expect(contaminanteInicial(null, ["pm10", "pm25"])).toBe("");
  });
});

describe("sitiosParaEstado", () => {
  const sitio = (sitio_code: string, tipo: string, activo = true) => ({
    sitio_code,
    nombre: sitio_code,
    tipo,
    activo,
    station_code: tipo === "cabina" ? sitio_code : null,
  });
  const SITIOS = [
    sitio("cordoba", "cabina"),
    sitio("cifa", "cabina"),
    sitio("laboratorio", "laboratorio"),
    sitio("service_externo", "service_externo"),
    sitio("deposito", "deposito", false),
  ];
  const codigos = (
    estado: string,
    actual?: { estado: string | null; sitio_code: string | null },
  ) => sitiosParaEstado(estado, SITIOS, actual).map((s) => s.sitio_code);

  it("en mantenimiento es el laboratorio o el service; lo demás, una cabina", () => {
    expect(codigos("en_mantenimiento")).toEqual([
      "laboratorio",
      "service_externo",
    ]);
    expect(codigos("midiendo")).toEqual(["cordoba", "cifa"]);
    expect(codigos("fuera_de_servicio")).toEqual(["cordoba", "cifa"]);
  });

  it("sin contaminante, el mismo estado no ofrece el sitio donde ya está", () => {
    // Salvo en mantenimiento: puede cambiar de proveedor sin moverse (V32).
    const enLab = { estado: "en_mantenimiento", sitio_code: "laboratorio" };
    expect(codigos("en_mantenimiento", enLab)).toEqual([
      "laboratorio",
      "service_externo",
    ]);
    const guardado = { estado: "fuera_de_servicio", sitio_code: "cifa" };
    expect(codigos("fuera_de_servicio", guardado)).toEqual(["cordoba"]);
    expect(codigos("midiendo", guardado)).toEqual(["cordoba", "cifa"]);
    // Midiendo en la misma cabina con otro contaminante sí es un cambio.
    const midiendo = { estado: "midiendo", sitio_code: "cifa" };
    expect(codigos("midiendo", midiendo)).toEqual(["cordoba", "cifa"]);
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
        station_code: "cordoba",
      },
      {
        sitio_code: "cifa",
        nombre: "CIFA",
        tipo: "cabina",
        activo: true,
        station_code: "cifa",
      },
      {
        sitio_code: "deposito",
        nombre: "Depósito",
        tipo: "deposito",
        activo: false,
        station_code: null,
      },
    ];
    const codigos = (salvo?: string) =>
      sitiosActivos(sitios, salvo).map((s) => s.sitio_code);
    // El depósito quedó inactivo (data V27): la historia lo nombra, pero no
    // se ofrece como destino ni en el filtro.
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
    estado_resultante: null,
    proveedor_id: null,
    proveedor: null,
    provocado_por: null,
    origen_montado_en: null,
    destino_montado_en: null,
    abre_mantenimiento_id: null,
    cierra_mantenimiento_id: null,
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
        station_code: "cordoba",
      },
      {
        sitio_code: "cifa",
        nombre: "CIFA",
        tipo: "cabina",
        activo: true,
        station_code: "cifa",
      },
      {
        sitio_code: "service",
        nombre: "Service",
        tipo: "service_externo",
        activo: true,
        station_code: null,
      },
    ],
    estados: [
      {
        estado: "midiendo",
        nombre: "Midiendo",
        descripcion: "",
        final: false,
        deducido: true,
      },
      {
        estado: "en_prueba",
        nombre: "A prueba",
        descripcion: "",
        final: false,
        deducido: true,
      },
      {
        estado: "fuera_de_servicio",
        nombre: "Fuera de servicio",
        descripcion: "",
        final: false,
        deducido: true,
      },
      {
        estado: "de_baja",
        nombre: "De baja",
        descripcion: "",
        final: true,
        deducido: true,
      },
    ],
  };
  // Como lo devuelve la API: del más nuevo al más viejo. El estado lo deduce
  // la base (estado_resultante).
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
      tipo: "retiro",
      instante: "2026-10-01T18:00:01Z",
      origen: { station_code: "cordoba", measurement: "co", rol: "prueba" },
      origen_sitio: "cordoba",
      destino_sitio: "cifa",
      estado_resultante: "fuera_de_servicio",
    }),
    mov({
      movimiento_id: 4,
      tipo: "mudanza",
      instante: "2026-10-01T18:00:00Z",
      origen: { station_code: "cordoba", measurement: "co", rol: "publica" },
      destino: { station_code: "cordoba", measurement: "co", rol: "prueba" },
      origen_sitio: "cordoba",
      destino_sitio: "cordoba",
      estado_resultante: "en_prueba",
      provocado_por: 40,
    }),
    // Un cambio de estado de antes de V32: no mueve, y el estado de la fila
    // es el deducido.
    mov({
      movimiento_id: 3,
      tipo: "cambio_estado",
      instante: "2026-08-29T03:00:00Z",
      estado: "operativo",
      estado_resultante: "midiendo",
    }),
    // Un movimiento de V22 no tiene sitio: el de su cabina.
    mov({
      movimiento_id: 2,
      tipo: "instalacion",
      instante: "2026-08-29T03:00:00Z",
      destino: { station_code: "cordoba", measurement: "co", rol: "publica" },
      estado_resultante: "midiendo",
    }),
    mov({ movimiento_id: 1, tipo: "alta", instante: "2026-08-29T03:00:00Z" }),
  ];
  const r = recorridoDelEquipo(log, NOMBRES);

  it("dice en qué sitio quedó y el estado que dedujo la base", () => {
    expect(r.get(1)).toEqual({
      sitio: null,
      estado: null,
      estadoCodigo: null,
      cambiaSitio: false,
      cambiaEstado: false,
    });
    expect(r.get(2)).toEqual({
      sitio: "Córdoba",
      estado: "Midiendo",
      estadoCodigo: "midiendo",
      cambiaSitio: true,
      cambiaEstado: true,
    });
    expect(r.get(3)).toMatchObject({
      sitio: "Córdoba",
      estado: "Midiendo",
      cambiaSitio: false,
      cambiaEstado: false,
    });
    // Recambio: pasa a prueba en la misma cabina.
    expect(r.get(4)).toMatchObject({
      sitio: "Córdoba",
      estado: "A prueba",
      cambiaSitio: false,
      cambiaEstado: true,
    });
    expect(r.get(5)).toMatchObject({
      sitio: "CIFA",
      estado: "Fuera de servicio",
      cambiaSitio: true,
      cambiaEstado: true,
    });
  });

  it("las anulaciones y lo anulado no cuentan ni tienen entrada", () => {
    expect(r.has(6)).toBe(false);
    expect(r.has(7)).toBe(false);
    expect(r.size).toBe(5);
  });

  it("una baja deja al equipo sin sitio y de baja", () => {
    const conBaja = recorridoDelEquipo(
      [
        mov({
          movimiento_id: 8,
          tipo: "baja",
          instante: "2026-12-01T12:00:00Z",
          origen_sitio: "cifa",
          estado: "de_baja",
          estado_resultante: "de_baja",
        }),
        ...log,
      ],
      NOMBRES,
    );
    expect(conBaja.get(8)).toEqual({
      sitio: null,
      estado: "De baja",
      estadoCodigo: "de_baja",
      cambiaSitio: true,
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
