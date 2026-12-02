// @vitest-environment node
//
// El repositorio del inventario: lee las vistas de V22 con los filtros como
// parámetros, y escribe SOLO por las funciones de `inventario`, dentro de una
// transacción de escritura con la zona de Buenos Aires.
import { beforeEach, describe, expect, it, vi } from "vitest";

const { queryAiredb, transaccionDeEscritura, consulta, state } = vi.hoisted(
  () => {
    const state = { filas: [] as unknown[] };
    const queryAiredb = vi.fn(
      async (_sql: string, _params?: unknown[]) => state.filas,
    );
    const consulta = vi.fn(async (sql: string, _params?: unknown[]) =>
      sql.includes("alta_instrumento")
        ? [{ instrument_id: 17 }]
        : [{ movimiento_id: "42" }],
    );
    const transaccionDeEscritura = vi.fn(
      async (fn: (c: typeof consulta) => Promise<unknown>) => fn(consulta),
    );
    return { queryAiredb, transaccionDeEscritura, consulta, state };
  },
);

vi.mock("@/db/airedb", () => ({ queryAiredb, transaccionDeEscritura }));

import {
  anularMovimiento,
  darDeAlta,
  listarInstrumentos,
  listarMovimientos,
  registrarMovimiento,
} from "@/lib/inventario/repository";

const plano = (s: unknown) => String(s).replace(/\s+/g, " ");
const sqls = () => consulta.mock.calls.map((c) => plano(c[0]));
const T = new Date("2026-10-01T18:00:00Z");
const INSTANTE = "2026-10-01T15:00:00-03:00";

beforeEach(() => {
  queryAiredb.mockClear();
  consulta.mockClear();
  transaccionDeEscritura.mockClear();
  state.filas = [];
});

describe("lectura", () => {
  it("lista los instrumentos de inventario.v_instrumentos, con su último movimiento", async () => {
    state.filas = [
      {
        instrument_id: 14,
        marca: "THERMO",
        modelo: "42i",
        serie: "CM23067047",
        station_code: "catalinas",
        station_name: "La Boca",
        measurement: "nox",
        instalado_desde: T,
        cadencia_seg: 5,
        rango_operativo: 1000,
        ultimo_movimiento_id: 36,
      },
      {
        instrument_id: 11,
        marca: "ACOEM",
        modelo: "SERINUS40",
        serie: "33-1304",
        station_code: null,
        station_name: null,
        measurement: null,
        instalado_desde: null,
        cadencia_seg: 5,
        rango_operativo: 1000,
        ultimo_movimiento_id: 35,
      },
    ];
    const r = await listarInstrumentos();
    const sql = plano(queryAiredb.mock.calls[0][0]);
    expect(sql).toContain("FROM inventario.v_instrumentos");
    expect(sql).toContain("u.anulable");
    expect(r[0].instalado_desde).toBe(T.toISOString());
    expect(r[1].instalado_desde).toBeNull();
  });

  it("lista el log con los filtros como $1 y $2, nunca interpolados", async () => {
    state.filas = [
      {
        movimiento_id: 36,
        tipo: "mudanza",
        instrument_id: 14,
        marca: "THERMO",
        modelo: "42i",
        serie: "CM23067047",
        instante: T,
        origen_station_code: "cordoba",
        origen_measurement: "nox",
        destino_station_code: "catalinas",
        destino_measurement: "nox",
        cadencia_seg: null,
        rango_operativo: null,
        anula_a: null,
        motivo: "Trasladado",
        registrado_por: "a@x",
        registrado_en: T,
        procedencia: "portal",
        anulado: false,
        anulable: true,
      },
    ];
    const r = await listarMovimientos({
      instrument_id: 14,
      station_code: "catalinas'; --",
    });
    const [sql, params] = queryAiredb.mock.calls[0];
    expect(plano(sql)).toContain("FROM inventario.v_movimiento");
    expect(sql).not.toContain("catalinas");
    expect(params).toEqual([14, "catalinas'; --"]);
    expect(r[0].origen).toEqual({
      station_code: "cordoba",
      measurement: "nox",
    });
    expect(r[0].destino).toEqual({
      station_code: "catalinas",
      measurement: "nox",
    });
    expect(r[0].instante).toBe(T.toISOString());
  });

  it("una anulación no tiene instante: viaja como null", async () => {
    state.filas = [
      {
        movimiento_id: 37,
        tipo: "anulacion",
        instrument_id: 14,
        marca: "THERMO",
        modelo: "42i",
        serie: "CM23067047",
        instante: null,
        origen_station_code: null,
        origen_measurement: null,
        destino_station_code: null,
        destino_measurement: null,
        cadencia_seg: null,
        rango_operativo: null,
        anula_a: 36,
        motivo: "Se cargó mal",
        registrado_por: "a@x",
        registrado_en: T,
        procedencia: "portal",
        anulado: false,
        anulable: false,
      },
    ];
    const [m] = await listarMovimientos({});
    expect(m.instante).toBeNull();
    expect(m.anula_a).toBe(36);
  });

  it("sin filtros manda NULL", async () => {
    await listarMovimientos({});
    expect(queryAiredb.mock.calls[0][1]).toEqual([null, null]);
  });
});

describe("escritura", () => {
  it("cada escritura abre una transacción en hora de Buenos Aires", async () => {
    await registrarMovimiento(
      {
        tipo: "retiro",
        instrument_id: 3,
        instante: INSTANTE,
        motivo: "m".repeat(10),
      },
      "a@x",
    );
    expect(transaccionDeEscritura).toHaveBeenCalledOnce();
    expect(sqls()[0]).toBe(
      "SET LOCAL TimeZone = 'America/Argentina/Buenos_Aires'",
    );
  });

  it("el alta sin lugar llama solo a alta_instrumento", async () => {
    const id = await darDeAlta(
      {
        marca: "THERMO",
        modelo: "42i",
        serie: "X1",
        cadencia_seg: 5,
        rango_operativo: null,
        instante: INSTANTE,
        motivo: "Llega de fábrica",
        instalar_en: null,
      },
      "a@x",
    );
    expect(id).toBe(17);
    expect(sqls().slice(1)).toEqual([
      "SELECT inventario.alta_instrumento($1, $2, $3, $4, $5, $6, $7, $8) AS instrument_id",
    ]);
    expect(consulta.mock.calls[1][1]).toEqual([
      "THERMO",
      "42i",
      "X1",
      5,
      null,
      INSTANTE,
      "Llega de fábrica",
      "a@x",
    ]);
  });

  it("el alta con lugar instala el aparato nuevo, en la misma transacción y el mismo instante", async () => {
    await darDeAlta(
      {
        marca: "THERMO",
        modelo: "42i",
        serie: "X1",
        cadencia_seg: 5,
        instante: INSTANTE,
        motivo: "Llega de fábrica",
        instalar_en: { station_code: "cifa", measurement: "nox" },
      },
      "a@x",
    );
    expect(transaccionDeEscritura).toHaveBeenCalledOnce();
    expect(sqls()[2]).toContain("inventario.instalar(");
    expect(consulta.mock.calls[2][1]).toEqual([
      17,
      "cifa",
      "nox",
      INSTANTE,
      "Llega de fábrica",
      "a@x",
    ]);
  });

  it.each([
    [
      "instalacion",
      "inventario.instalar(",
      { destino: { station_code: "cifa", measurement: "o3" } },
      [3, "cifa", "o3", INSTANTE, "motivo largo", "a@x"],
    ],
    [
      "mudanza",
      "inventario.mudar(",
      { destino: { station_code: "cifa", measurement: "o3" } },
      [3, "cifa", "o3", INSTANTE, "motivo largo", "a@x"],
    ],
    ["retiro", "inventario.retirar(", {}, [3, INSTANTE, "motivo largo", "a@x"]],
  ] as const)("%s llama a su función", async (tipo, funcion, extra, params) => {
    const id = await registrarMovimiento(
      {
        tipo,
        instrument_id: 3,
        instante: INSTANTE,
        motivo: "motivo largo",
        ...extra,
      } as Parameters<typeof registrarMovimiento>[0],
      "a@x",
    );
    expect(id).toBe(42);
    expect(sqls()[1]).toContain(funcion);
    expect(consulta.mock.calls[1][1]).toEqual(params);
  });

  it("anular llama a inventario.anular con el usuario de la sesión", async () => {
    const id = await anularMovimiento(36, "Se cargó mal", "a@x");
    expect(id).toBe(42);
    expect(sqls()[1]).toBe(
      "SELECT inventario.anular($1, $2, $3) AS movimiento_id",
    );
    expect(consulta.mock.calls[1][1]).toEqual([36, "Se cargó mal", "a@x"]);
  });

  it("ninguna escritura toca una tabla directo", async () => {
    await anularMovimiento(36, "Se cargó mal", "a@x");
    await darDeAlta(
      {
        marca: "THERMO",
        modelo: "42i",
        serie: "X1",
        cadencia_seg: 5,
        instante: INSTANTE,
        motivo: "Llega de fábrica",
        instalar_en: { station_code: "cifa", measurement: "nox" },
      },
      "a@x",
    );
    for (const s of sqls()) {
      expect(s).not.toMatch(/\b(INSERT|UPDATE|DELETE)\b/i);
    }
  });
});
