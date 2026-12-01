// @vitest-environment node
//
// El servicio hace dos cosas con lo que devuelven las vistas: cose los tres
// arreglos paralelos de contaminantes en una lista, y decide el índice de la
// Ciudad. Las dos pueden salir mal sin que nada falle: un arreglo desfasado le
// pone a un contaminante la categoría de otro, y una Ciudad "promediada" o
// elegida por el primer elemento esconde la peor estación.
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { IcaEstacion } from "@/lib/ica/models";
import type { FilaEstacion } from "@/lib/ica/repository";

vi.mock("@/lib/ica/repository", () => ({
  fetchIcaEstaciones: vi.fn(),
  fetchIcaCategorias: vi.fn(),
  fetchNombresDeParametros: vi.fn(),
  fetchTramosEpa: vi.fn(),
  fetchTramosEea: vi.fn(),
  fetchConversion: vi.fn(),
  fetchEstacionesTipo: vi.fn(),
  fetchIcaDiario: vi.fn(),
}));

import {
  fetchConversion,
  fetchEstacionesTipo,
  fetchIcaCategorias,
  fetchIcaDiario,
  fetchIcaEstaciones,
  fetchNombresDeParametros,
  fetchTramosEea,
  fetchTramosEpa,
} from "@/lib/ica/repository";
import {
  ciudadDe,
  columnasEea,
  columnasEpa,
  getIca,
  getIcaDiario,
  getMetodo,
} from "@/lib/ica/service";

const HORA = new Date("2026-11-10T16:00:00.000Z");

function fila(parcial: Partial<FilaEstacion>): FilaEstacion {
  return {
    station_code: "cordoba",
    station_name: "Córdoba",
    latitude: -34.6,
    longitude: -58.39,
    station_type: "transito",
    station_zone: "Residencial-comercial",
    station_description: "Sobre una avenida",
    ts_hour: HORA,
    categoria: 3,
    categoria_nombre: "Insalubre para grupos sensibles",
    color_hex: "#FF7E00",
    valor: 105,
    contaminante_principal: "no2",
    contaminantes: ["no2", "pm25", "co"],
    categorias: [3, 2, 1],
    subindices: [105, 71, 11],
    indice_completo: true,
    concentraciones: null,
    ...parcial,
  };
}

const SIN_INDICE: Partial<FilaEstacion> = {
  ts_hour: null,
  categoria: null,
  categoria_nombre: null,
  color_hex: null,
  valor: null,
  contaminante_principal: null,
  contaminantes: null,
  categorias: null,
  subindices: null,
  indice_completo: null,
  concentraciones: null,
};

function estacion(parcial: Partial<IcaEstacion>): IcaEstacion {
  return {
    station_code: "x",
    station_name: "X",
    latitude: null,
    longitude: null,
    station_type: null,
    station_zone: null,
    station_description: null,
    ts_hour: null,
    categoria: null,
    categoria_nombre: null,
    color_hex: null,
    valor: null,
    contaminante_principal: null,
    contaminantes: [],
    indice_completo: null,
    ...parcial,
  };
}

describe("getIca", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(fetchIcaCategorias).mockResolvedValue([
      { categoria: 1, nombre: "Buena", color_hex: "#00E400" },
    ]);
    vi.mocked(fetchNombresDeParametros).mockResolvedValue({
      no2: "NO₂",
      pm25: "PM₂.₅",
    });
    vi.mocked(fetchIcaEstaciones).mockResolvedValue([fila({})]);
  });

  it("pide las tres cosas con el índice elegido", async () => {
    const res = await getIca("EEA");

    expect(fetchIcaEstaciones).toHaveBeenCalledWith("EEA", null);
    expect(fetchIcaCategorias).toHaveBeenCalledWith("EEA");
    expect(res.indice).toBe("EEA");
    expect(res.hora).toBeNull();
    expect(res.categorias).toHaveLength(1);
  });

  it("con hora, la pide al repositorio y la devuelve como ISO", async () => {
    const hora = new Date("2026-11-21T16:00:00.000Z");

    const res = await getIca("EPA", hora);

    expect(fetchIcaEstaciones).toHaveBeenCalledWith("EPA", hora);
    expect(res.hora).toBe("2026-11-21T16:00:00.000Z");
  });

  it("cose los tres arreglos en una lista, en el orden que vienen", async () => {
    const res = await getIca("EPA");

    expect(res.estaciones[0].contaminantes).toMatchObject([
      { parameter_code: "no2", nombre: "NO₂", categoria: 3, subindice: 105 },
      { parameter_code: "pm25", nombre: "PM₂.₅", categoria: 2, subindice: 71 },
      // dim.parameters no trajo el nombre de "co": se muestra el código, no se cae.
      { parameter_code: "co", nombre: "co", categoria: 1, subindice: 11 },
    ]);
  });

  // El detalle llega en un json_agg sin orden: se busca por código. Si se
  // cosiera por posición, el NO₂ mostraría la concentración del PM₂.₅.
  it("le pone a cada contaminante SU concentración, aunque el detalle venga en otro orden", async () => {
    vi.mocked(fetchIcaEstaciones).mockResolvedValue([
      fila({
        concentraciones: [
          {
            parameter_code: "pm25",
            ventana: "nowcast",
            concentracion: 22.4,
            unidad: "µg/m³",
            medido: 25,
            unidad_medida: "µg/m³",
          },
          {
            parameter_code: "no2",
            ventana: "1h",
            concentracion: 120,
            unidad: "ppb",
            medido: 120,
            unidad_medida: "ppb",
          },
        ],
      }),
    ]);

    const [no2, pm25, co] = (await getIca("EPA")).estaciones[0].contaminantes;

    expect(no2).toMatchObject({
      ventana: "1h",
      concentracion: 120,
      unidad: "ppb",
    });
    expect(pm25).toMatchObject({
      ventana: "nowcast",
      concentracion: 22.4,
      medido: 25,
    });
    // Sin detalle para "co": nulls, no la concentración de otro.
    expect(co).toMatchObject({
      ventana: null,
      concentracion: null,
      unidad: null,
      medido: null,
      unidad_medida: null,
    });
  });

  it("en el índice europeo los subíndices vienen en null y así salen", async () => {
    vi.mocked(fetchIcaEstaciones).mockResolvedValue([
      fila({
        valor: null,
        contaminantes: ["no2"],
        categorias: [3],
        subindices: [null],
      }),
    ]);

    const res = await getIca("EEA");

    expect(res.estaciones[0].valor).toBeNull();
    expect(res.estaciones[0].contaminantes[0].subindice).toBeNull();
  });

  it("la hora sale como ISO", async () => {
    const res = await getIca("EPA");

    expect(res.estaciones[0].ts_hour).toBe("2026-11-10T16:00:00.000Z");
  });

  // El LEFT JOIN deja a la estación sin índice con todo en NULL: tiene que
  // seguir en la respuesta, sin contaminantes y sin romper.
  it("una estación sin índice queda en la lista, vacía", async () => {
    vi.mocked(fetchIcaEstaciones).mockResolvedValue([
      fila({ station_code: "cifa", station_name: "CIFA", ...SIN_INDICE }),
    ]);

    const res = await getIca("EPA");

    expect(res.estaciones[0]).toMatchObject({
      station_code: "cifa",
      ts_hour: null,
      categoria: null,
      contaminantes: [],
    });
    expect(res.ciudad).toBeNull();
  });

  it("la Ciudad sale de las estaciones que se devuelven", async () => {
    vi.mocked(fetchIcaEstaciones).mockResolvedValue([
      fila({
        station_code: "centenario",
        station_name: "Centenario",
        categoria: 1,
        valor: 30,
      }),
      fila({}),
      fila({ station_code: "cifa", station_name: "CIFA", ...SIN_INDICE }),
    ]);

    const res = await getIca("EPA");

    expect(res.ciudad).toMatchObject({
      station_code: "cordoba",
      // La hora de la peor estación: la tarjeta de la Ciudad la nombra.
      ts_hour: "2026-11-10T16:00:00.000Z",
      categoria: 3,
      valor: 105,
      contaminante_principal: "no2",
      n_estaciones: 2,
    });
  });
});

describe("ciudadDe", () => {
  it("es la PEOR estación, no la primera ni un promedio", () => {
    const ciudad = ciudadDe([
      estacion({ station_code: "a", categoria: 1, valor: 20 }),
      estacion({ station_code: "b", categoria: 4, valor: 160 }),
      estacion({ station_code: "c", categoria: 2, valor: 80 }),
    ]);

    expect(ciudad?.station_code).toBe("b");
    expect(ciudad?.valor).toBe(160);
  });

  it("a igual categoría gana el AQI más alto", () => {
    const ciudad = ciudadDe([
      estacion({ station_code: "a", categoria: 2, valor: 60 }),
      estacion({ station_code: "b", categoria: 2, valor: 95 }),
    ]);

    expect(ciudad?.station_code).toBe("b");
  });

  // El índice europeo no tiene número: con la misma categoría no hay con qué
  // desempatar y queda la primera de la lista (orden estable).
  it("sin número, a igual categoría queda la primera", () => {
    const ciudad = ciudadDe([
      estacion({ station_code: "a", categoria: 3 }),
      estacion({ station_code: "b", categoria: 3 }),
    ]);

    expect(ciudad?.station_code).toBe("a");
    expect(ciudad?.valor).toBeNull();
  });

  it("no cuenta las estaciones sin índice", () => {
    const ciudad = ciudadDe([
      estacion({ station_code: "a", categoria: 2, valor: 60 }),
      estacion({ station_code: "b" }),
    ]);

    expect(ciudad?.n_estaciones).toBe(1);
  });

  it("sin ninguna estación con índice no hay Ciudad", () => {
    expect(ciudadDe([estacion({}), estacion({})])).toBeNull();
    expect(ciudadDe([])).toBeNull();
  });
});

describe("tabla de cortes", () => {
  const tramoEpa = (
    parameter_code: string,
    window_code: string,
    categoria: number,
    c_lo: string,
    c_hi: string,
    abierto = false,
  ) => ({
    parameter_code,
    nombre: parameter_code.toUpperCase(),
    window_code,
    unidad: "ppm",
    c_lo,
    c_hi,
    abierto,
    categoria,
  });

  it("EPA: una columna por contaminante y ventana, en el orden de la Tabla 6", () => {
    const columnas = columnasEpa([
      tramoEpa("no2", "1h", 1, "0", "53"),
      tramoEpa("o3", "1h", 3, "0.125", "0.164"),
      tramoEpa("o3", "8h", 1, "0.000", "0.054"),
      tramoEpa("o3", "8h", 2, "0.055", "0.070"),
      tramoEpa("pm25", "24h", 6, "225.5", "325.4", true),
    ]);

    expect(columnas.map((c) => `${c.parameter_code} ${c.ventana}`)).toEqual([
      "o3 8h",
      "o3 1h",
      "pm25 24h",
      "no2 1h",
    ]);
    expect(columnas[0].tramos).toEqual([
      { categoria: 1, desde: "0.000", hasta: "0.054", abierto: false },
      { categoria: 2, desde: "0.055", hasta: "0.070", abierto: false },
    ]);
    expect(columnas[2].tramos[0]).toMatchObject({ abierto: true });
  });

  it("EEA: una columna por contaminante, en el orden de la Tabla 5.2; la última banda, abierta", () => {
    const columnas = columnasEea([
      {
        parameter_code: "no2",
        nombre: "NO₂",
        unidad: "µg/m³",
        categoria: 1,
        c_lo: "0",
        c_hi: "10",
      },
      {
        parameter_code: "pm25",
        nombre: "PM₂.₅",
        unidad: "µg/m³",
        categoria: 1,
        c_lo: "0",
        c_hi: "5",
      },
      {
        parameter_code: "pm25",
        nombre: "PM₂.₅",
        unidad: "µg/m³",
        categoria: 6,
        c_lo: "140",
        c_hi: null,
      },
    ]);

    expect(columnas.map((c) => c.parameter_code)).toEqual(["pm25", "no2"]);
    expect(columnas[0].ventana).toBe("1h");
    expect(columnas[0].tramos[1]).toEqual({
      categoria: 6,
      desde: "140",
      hasta: null,
      abierto: true,
    });
  });

  describe("getMetodo", () => {
    beforeEach(() => {
      vi.clearAllMocks();
      vi.mocked(fetchIcaCategorias).mockResolvedValue([]);
      vi.mocked(fetchTramosEpa).mockResolvedValue([]);
      vi.mocked(fetchTramosEea).mockResolvedValue([]);
      vi.mocked(fetchEstacionesTipo).mockResolvedValue([
        {
          station_code: "cordoba",
          station_name: "Córdoba",
          station_type: "transito",
        },
      ]);
      vi.mocked(fetchConversion).mockResolvedValue([
        {
          parameter_code: "no2",
          nombre: "NO₂",
          masa_molar: 46.005,
          temperatura_k: 293,
          presion_kpa: 101.3,
          factor: 1.913,
        },
      ]);
    });

    it("EPA: sus cortes y sus categorías, sin conversión", async () => {
      const metodo = await getMetodo("EPA");

      expect(fetchIcaCategorias).toHaveBeenCalledWith("EPA");
      expect(fetchTramosEpa).toHaveBeenCalled();
      expect(fetchTramosEea).not.toHaveBeenCalled();
      expect(fetchConversion).not.toHaveBeenCalled();
      expect(metodo.conversion).toEqual([]);
      // Los tipos de estación van en los dos: el modal dice qué necesita cada uno.
      expect(metodo.estaciones[0].station_type).toBe("transito");
    });

    it("EEA: sus bandas, sus categorías y la conversión de los gases", async () => {
      const metodo = await getMetodo("EEA");

      expect(fetchIcaCategorias).toHaveBeenCalledWith("EEA");
      expect(fetchTramosEea).toHaveBeenCalled();
      expect(fetchTramosEpa).not.toHaveBeenCalled();
      expect(metodo.conversion[0].factor).toBe(1.913);
      expect(fetchEstacionesTipo).toHaveBeenCalled();
    });
  });
});

describe("getIcaDiario", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(fetchNombresDeParametros).mockResolvedValue({ pm25: "PM₂.₅" });
    vi.mocked(fetchIcaDiario).mockResolvedValue([
      {
        dia: "2026-11-30",
        categoria: 2,
        categoria_nombre: "Moderada",
        color_hex: "#FFFF00",
        valor: 62,
        contaminante_principal: "pm25",
        indice_completo: true,
      },
    ]);
  });

  // Martes 1/12 a las 22:30 de Buenos Aires (01:30 UTC del 2/12): "hoy" es el
  // día local, no el de UTC.
  const AHORA = new Date("2026-12-02T01:30:00Z");

  it("pide las cinco semanas que terminan en la de hoy, desde las 00:00 locales", async () => {
    const r = await getIcaDiario("EPA", "centenario", AHORA);

    expect(r.hoy).toBe("2026-12-01");
    expect(r.desde).toBe("2026-11-02");
    expect(fetchIcaDiario).toHaveBeenCalledWith(
      "EPA",
      "centenario",
      new Date("2026-11-02T03:00:00.000Z"),
    );
  });

  it("nombra el contaminante principal con dim.parameters", async () => {
    const r = await getIcaDiario("EPA", "centenario", AHORA);

    expect(r.dias[0]).toMatchObject({
      dia: "2026-11-30",
      contaminante_principal: "pm25",
      contaminante_nombre: "PM₂.₅",
    });
  });
});
