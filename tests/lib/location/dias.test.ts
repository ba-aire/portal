import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/db/airedb", () => ({ queryAiredb: vi.fn() }));

import { queryAiredb } from "@/db/airedb";
import {
  DIAS,
  enUnidadDelParametro,
  type FilaLimite,
  fechasDesde,
  limitesDe,
  nombreNorma,
  rangoDias,
  valoresPorDia,
} from "@/lib/location/dias";
import { fetchDias } from "@/lib/location/dias-repository";

const limite = (p: Partial<FilaLimite>): FilaLimite => ({
  autoridad: "GCBA",
  norma: "Res. 68/APRA/21 Anexo I (etapa 3)",
  parametro: "no2",
  ventana: "1h",
  unidad: "ppb",
  valorVol: 106,
  unidadVol: "ppb",
  valorMasa: 200,
  unidadMasa: "µg/m³",
  ...p,
});

describe("rangoDias", () => {
  it("son los 14 días cerrados, hasta las 00 de hoy en hora argentina", () => {
    // 23:30 del 24/12 en Buenos Aires: el 24 todavía no cerró.
    const { desde, hasta } = rangoDias(new Date("2026-12-25T02:30:00Z"));
    expect(hasta.toISOString()).toBe("2026-12-24T03:00:00.000Z");
    const fechas = fechasDesde(desde);
    expect(fechas).toHaveLength(DIAS);
    expect(fechas[0]).toBe("2026-12-10");
    expect(fechas.at(-1)).toBe("2026-12-23");
  });
});

describe("valoresPorDia", () => {
  it("un lugar por día, null sin fila, y descarta lo de afuera", () => {
    const fechas = fechasDesde(new Date("2026-12-10T03:00:00Z"));
    const v = valoresPorDia(
      [
        { ventana: "24h", parametro: "co", fecha: "2026-12-11", valor: 0.4 },
        { ventana: "24h", parametro: "co", fecha: "2026-12-24", valor: 9 },
      ],
      fechas,
    );
    expect(v["24h"].co).toHaveLength(DIAS);
    expect(v["24h"].co.slice(0, 3)).toEqual([null, 0.4, null]);
    expect(v["24h"].co).not.toContain(9);
    expect(v["1h"]).toEqual({});
  });
});

describe("límites", () => {
  it("se toman en la unidad del parámetro, cambiando solo el prefijo", () => {
    expect(enUnidadDelParametro(limite({}))).toBe(106);
    expect(
      enUnidadDelParametro(limite({ valorVol: 0.12, unidadVol: "ppm" })),
    ).toBe(120);
    const pm10 = { unidad: "ug/m3", valorVol: null, unidadVol: null };
    expect(
      enUnidadDelParametro(
        limite({ ...pm10, valorMasa: 0.15, unidadMasa: "mg/m³" }),
      ),
    ).toBe(150);
    // La EPA carga la masa del PM en la columna de volumen.
    expect(
      enUnidadDelParametro(
        limite({
          ...pm10,
          valorVol: 35,
          unidadVol: "µg/m³",
          valorMasa: null,
          unidadMasa: null,
        }),
      ),
    ).toBe(35);
  });

  it("un gas publicado solo en masa no se convierte: no se ofrece", () => {
    const oms = limite({ autoridad: "OMS", valorVol: null, unidadVol: null });
    expect(enUnidadDelParametro(oms)).toBeNull();
    expect(limitesDe([oms])).toEqual([]);
  });

  it("nombra la norma como se la conoce", () => {
    expect(nombreNorma("GCBA", "Res. 68/APRA/21 Anexo I (etapa 3)")).toBe(
      "Res. 68/APRA/21, etapa 3",
    );
    expect(nombreNorma("GCBA", "Dec. 198/GCBA/06 Anexo III")).toBe(
      "Dec. 198/GCBA/06",
    );
    expect(nombreNorma("EPA", "NAAQS § 50.6 (1987)")).toBe("EPA NAAQS");
    expect(nombreNorma("OMS", "OMS AQG 2021 (AQG 2021)")).toBe("OMS 2021");
    expect(nombreNorma("Nacion", "Ley 20284")).toBe("Ley 20284");
  });

  it("primero la Res. 68, y dentro de cada norma la ventana más larga", () => {
    const ids = limitesDe([
      limite({ autoridad: "EPA", norma: "NAAQS § 50.8 (1971)" }),
      limite({ norma: "Norma nueva" }),
      limite({}),
      limite({ ventana: "8h" }),
      limite({ norma: "Dec. 198/GCBA/06 Anexo III" }),
    ]).map((l) => l.id);
    expect(ids).toEqual([
      "Res. 68/APRA/21, etapa 3|8h",
      "Res. 68/APRA/21, etapa 3|1h",
      "Dec. 198/GCBA/06|1h",
      "EPA NAAQS|1h",
      "Norma nueva|1h",
    ]);
  });
});

describe("fetchDias", () => {
  beforeEach(() => vi.clearAllMocks());

  it("la estación y las fechas viajan como parámetros", async () => {
    vi.mocked(queryAiredb)
      .mockResolvedValueOnce([
        {
          ventana: "1h",
          parameter_code: "no2",
          fecha: "2026-12-24",
          valor: "20.5",
        },
      ])
      .mockResolvedValueOnce([
        {
          autoridad: "GCBA",
          norma: "Res. 68/APRA/21 Anexo I (etapa 3)",
          parameter_code: "no2",
          window_code: "1h",
          unit: "ppb",
          valor_vol: "106",
          unidad_vol: "ppb",
          valor_masa: null,
          unidad_masa: null,
        },
      ]);
    const d = await fetchDias("centenario", new Date("2026-12-25T15:00:00Z"));
    expect(d.valores["1h"].no2.at(-1)).toBe(20.5);
    expect(d.limites).toEqual([
      {
        id: "Res. 68/APRA/21, etapa 3|1h",
        parametro: "no2",
        norma: "Res. 68/APRA/21, etapa 3",
        ventana: "1h",
        valor: 106,
      },
    ]);
    const [sql, params] = vi.mocked(queryAiredb).mock.calls[0];
    expect(sql).not.toContain("centenario");
    expect(params?.[0]).toBe("centenario");
    expect(params?.[3]).toEqual(new Date("2026-12-25T03:00:00Z"));
    // Solo ventanas válidas, y solo lo que rige hoy.
    expect(sql.match(/is_valid/g)).toHaveLength(3);
    expect(vi.mocked(queryAiredb).mock.calls[1][0]).toContain(
      "norma.v_limite_vigente",
    );
  });
});
