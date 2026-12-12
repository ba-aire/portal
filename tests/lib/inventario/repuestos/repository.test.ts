// @vitest-environment node
//
// El repositorio de los repuestos: lee las vistas de V31 y escribe SOLO por las
// funciones de `inventario`, en una transacción de escritura con la zona de
// Buenos Aires.
import { beforeEach, describe, expect, it, vi } from "vitest";

const { queryAiredb, transaccionDeEscritura, consulta, state } = vi.hoisted(
  () => {
    const state = { filas: [] as unknown[] };
    const queryAiredb = vi.fn(
      async (_sql: string, _params?: unknown[]) => state.filas,
    );
    const consulta = vi.fn(async (sql: string, _params?: unknown[]) =>
      sql.includes("alta_repuesto")
        ? [{ repuesto_id: 6 }]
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
  altaRepuesto,
  anularMovimientoStock,
  editarRepuesto,
  listarMovimientosStock,
  listarRepuestos,
  registrarMovimientoStock,
} from "@/lib/inventario/repuestos/repository";

const plano = (s: unknown) => String(s).replace(/\s+/g, " ");
const sqls = () => consulta.mock.calls.map((c) => plano(c[0]));
const llamadas = () => sqls().filter((s) => !s.startsWith("SET LOCAL"));
const INSTANTE = "2026-12-01T10:00:00-03:00";
const MOTIVO = "Compra de prueba, remito 123";
const REPUESTO = {
  marca: "Met One",
  numero_parte: "460130",
  descripcion: "Cinta de filtro del BAM 1020",
  unidad: "rollo",
  model_ids: [7, 8],
};

beforeEach(() => {
  vi.clearAllMocks();
  state.filas = [];
});

describe("lectura", () => {
  it("el catálogo de v_repuestos con el stock de v_stock, en ISO", async () => {
    state.filas = [
      {
        repuesto_id: 1,
        cantidad_total: 3,
        stock: [
          {
            sitio_code: "cifa",
            cantidad: 3,
            // json_build_object deja el offset de la sesión.
            ultimo_movimiento: "2026-11-10T10:00:00-03:00",
          },
        ],
      },
    ];
    const [r] = await listarRepuestos();
    const sql = plano(queryAiredb.mock.calls[0][0]);
    expect(sql).toContain("FROM inventario.v_repuestos r");
    expect(sql).toContain("FROM inventario.v_stock s");
    expect(r.stock[0].ultimo_movimiento).toBe("2026-11-10T13:00:00.000Z");
  });

  it("el libro de UN repuesto, con el repuesto como parámetro", async () => {
    state.filas = [
      {
        movimiento_id: 9,
        instante: null,
        registrado_en: new Date("2026-12-01T12:05:00Z"),
      },
    ];
    const [m] = await listarMovimientosStock(4);
    const [sql, params] = queryAiredb.mock.calls[0];
    expect(plano(sql)).toContain("FROM inventario.v_stock_movimiento m");
    expect(plano(sql)).toContain("WHERE m.repuesto_id = $1");
    expect(params).toEqual([4]);
    expect(m.instante).toBeNull();
    expect(m.registrado_en).toBe("2026-12-01T12:05:00.000Z");
  });
});

describe("escritura", () => {
  it("el alta y la edición, por alta_repuesto y editar_repuesto", async () => {
    expect(await altaRepuesto(REPUESTO, "ana")).toBe(6);
    expect(sqls()[0]).toBe(
      "SET LOCAL TimeZone = 'America/Argentina/Buenos_Aires'",
    );
    await editarRepuesto(6, REPUESTO, "ana");
    expect(llamadas()).toEqual([
      "SELECT inventario.alta_repuesto($1, $2, $3, $4, $5, $6) AS repuesto_id",
      "SELECT inventario.editar_repuesto($1, $2, $3, $4, $5, $6, $7)",
    ]);
    expect(consulta.mock.calls[1][1]).toEqual([
      "Met One",
      "460130",
      "Cinta de filtro del BAM 1020",
      "rollo",
      [7, 8],
      "ana",
    ]);
    expect(consulta.mock.calls[3][1]).toEqual([
      6,
      "Met One",
      "460130",
      "Cinta de filtro del BAM 1020",
      "rollo",
      [7, 8],
      "ana",
    ]);
  });

  it("cada movimiento va a su función, y el id bigint vuelve como número", async () => {
    const base = { repuesto_id: 4, instante: INSTANTE, motivo: MOTIVO };
    expect(
      await registrarMovimientoStock(
        { tipo: "ingreso", sitio: "catalinas", cantidad: 3, ...base },
        "ana",
      ),
    ).toBe(42);
    await registrarMovimientoStock(
      {
        tipo: "traslado",
        origen: "cifa",
        destino: "catalinas",
        cantidad: 1,
        ...base,
      },
      "ana",
    );
    await registrarMovimientoStock(
      { tipo: "ajuste", sitio: "cifa", contado: 0, ...base },
      "ana",
    );
    expect(llamadas()).toEqual([
      "SELECT inventario.ingresar_repuesto($1, $2, $3, $4, $5, $6, $7) AS movimiento_id",
      "SELECT inventario.trasladar_repuesto($1, $2, $3, $4, $5, $6, $7) AS movimiento_id",
      "SELECT inventario.ajustar_repuesto($1, $2, $3, $4, $5, $6) AS movimiento_id",
    ]);
    // Sin proveedor, va null.
    expect(consulta.mock.calls[1][1]).toEqual([
      4,
      "catalinas",
      3,
      null,
      INSTANTE,
      MOTIVO,
      "ana",
    ]);
    expect(consulta.mock.calls[3][1]).toEqual([
      4,
      "cifa",
      "catalinas",
      1,
      INSTANTE,
      MOTIVO,
      "ana",
    ]);
    expect(consulta.mock.calls[5][1]).toEqual([
      4,
      "cifa",
      0,
      INSTANTE,
      MOTIVO,
      "ana",
    ]);
  });

  it("anula por anular_stock", async () => {
    expect(await anularMovimientoStock(7, MOTIVO, "ana")).toBe(42);
    expect(llamadas()).toEqual([
      "SELECT inventario.anular_stock($1, $2, $3) AS movimiento_id",
    ]);
    expect(consulta.mock.calls[1][1]).toEqual([7, MOTIVO, "ana"]);
    expect(transaccionDeEscritura).toHaveBeenCalledTimes(1);
  });
});
