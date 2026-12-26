// @vitest-environment node
//
// El repositorio de los cilindros: lee las vistas de V30 con el cilindro como
// parámetro, y escribe SOLO por las funciones de `inventario`, en una
// transacción de escritura con la zona de Buenos Aires. El alta con PDF
// adjunta el certificado en la MISMA transacción.
import { beforeEach, describe, expect, it, vi } from "vitest";

const { queryAiredb, transaccionDeEscritura, consulta, state } = vi.hoisted(
  () => {
    const state = { filas: [] as unknown[] };
    const queryAiredb = vi.fn(
      async (_sql: string, _params?: unknown[]) => state.filas,
    );
    const consulta = vi.fn(async (sql: string, _params?: unknown[]) =>
      sql.includes("alta_cilindro")
        ? [{ cilindro_id: 8 }]
        : sql.includes("alta_proveedor")
          ? [{ proveedor_id: 4 }]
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
  adjuntarCertificado,
  altaCilindro,
  anularMovimientoCilindro,
  editarCilindro,
  leerDocumento,
  listarCilindros,
  listarMovimientosCilindro,
  registrarMovimientoCilindro,
} from "@/lib/inventario/cilindros/repository";
import {
  altaProveedor,
  editarProveedor,
} from "@/lib/inventario/proveedores/repository";

const plano = (s: unknown) => String(s).replace(/\s+/g, " ");
const sqls = () => consulta.mock.calls.map((c) => plano(c[0]));
const INSTANTE = "2026-12-01T10:00:00-03:00";
const MOTIVO = "Llega del proveedor con su certificado";
const PDF = {
  nombre: "cert.pdf",
  contenido: new Uint8Array([37, 80, 68, 70, 45]),
};
const ALTA = {
  numero_cilindro: "CC-123",
  gas: "co" as const,
  concentracion: 40.1,
  unidad: "ppm" as const,
  incertidumbre: 1,
  certificado: "CERT-9",
  certificado_el: "2026-11-01",
  vence_el: "2028-11-01",
  proveedor_id: 3,
  valvula_cga: "350",
  sitio: "catalinas",
  instante: INSTANTE,
  motivo: MOTIVO,
};

beforeEach(() => {
  vi.clearAllMocks();
  state.filas = [];
});

describe("lectura", () => {
  it("lista los cilindros de v_cilindros, con las fechas en ISO", async () => {
    const T = new Date("2026-11-03T13:00:00Z");
    state.filas = [
      {
        cilindro_id: 2,
        ubicado_desde: T,
        en_uso_desde: null,
        de_baja_desde: null,
        alta_el: T,
      },
    ];
    const [c] = await listarCilindros();
    expect(plano(queryAiredb.mock.calls[0][0])).toContain(
      "FROM inventario.v_cilindros",
    );
    expect(c.ubicado_desde).toBe("2026-11-03T13:00:00.000Z");
    expect(c.en_uso_desde).toBeNull();
  });

  it("el log de UN cilindro, con el cilindro como parámetro", async () => {
    state.filas = [
      {
        movimiento_id: 9,
        instante: null,
        registrado_en: new Date("2026-12-01T12:05:00Z"),
      },
    ];
    const [m] = await listarMovimientosCilindro(2);
    const [sql, params] = queryAiredb.mock.calls[0];
    expect(plano(sql)).toContain("FROM inventario.v_cilindro_movimiento m");
    expect(plano(sql)).toContain("WHERE m.cilindro_id = $1");
    expect(params).toEqual([2]);
    expect(m.instante).toBeNull();
    expect(m.registrado_en).toBe("2026-12-01T12:05:00.000Z");
  });

  it("un documento por su id, o null si no está", async () => {
    expect(await leerDocumento(5)).toBeNull();
    expect(queryAiredb.mock.calls[0][1]).toEqual([5]);
  });
});

describe("escritura", () => {
  it("el alta llama a alta_cilindro con la zona de Buenos Aires", async () => {
    expect(await altaCilindro(ALTA, "ana@example.com")).toBe(8);
    expect(sqls()[0]).toBe(
      "SET LOCAL TimeZone = 'America/Argentina/Buenos_Aires'",
    );
    expect(sqls()[1]).toContain("inventario.alta_cilindro(");
    expect(consulta.mock.calls[1][1]).toEqual([
      "CC-123",
      "co",
      40.1,
      "ppm",
      1,
      null,
      null,
      "CERT-9",
      "2026-11-01",
      "2028-11-01",
      3,
      null,
      "350",
      null,
      null,
      null,
      null,
      "catalinas",
      INSTANTE,
      MOTIVO,
      "ana@example.com",
    ]);
    expect(sqls()).toHaveLength(2);
  });

  it("el alta pasa el NOx, las presiones, el volumen y el número de parte", async () => {
    await altaCilindro(
      {
        ...ALTA,
        gas: "no",
        nox_concentracion: 80.3,
        nox_incertidumbre: 1.4,
        presion_llenado_psig: 2215,
        presion_minima_psig: 150,
        volumen_ft3: 83.4,
        numero_parte: "E02NI99E80ACC9C",
        fabricante: "Airgas",
      },
      "ana@example.com",
    );
    const params = consulta.mock.calls[1][1] as unknown[];
    expect(params.slice(4, 7)).toEqual([1, 80.3, 1.4]);
    expect(params.slice(10, 17)).toEqual([
      3,
      "Airgas",
      "350",
      2215,
      150,
      83.4,
      "E02NI99E80ACC9C",
    ]);
  });

  it("la edición llama a editar_cilindro con el cilindro primero y sin gas", async () => {
    const { gas: _g, sitio: _s, instante: _i, ...datos } = ALTA;
    expect(
      await editarCilindro(
        2,
        {
          ...datos,
          incertidumbre: null,
          fabricante: "Linde",
          valvula_cga: null,
        },
        "ana@example.com",
      ),
    ).toBe(42);
    expect(sqls()[0]).toBe(
      "SET LOCAL TimeZone = 'America/Argentina/Buenos_Aires'",
    );
    expect(sqls()[1]).toContain("inventario.editar_cilindro(");
    expect(consulta.mock.calls[1][1]).toEqual([
      2,
      "CC-123",
      40.1,
      "ppm",
      null,
      null,
      null,
      "CERT-9",
      "2026-11-01",
      "2028-11-01",
      3,
      "Linde",
      null,
      null,
      null,
      null,
      null,
      MOTIVO,
      "ana@example.com",
    ]);
  });

  it("con PDF, lo adjunta al cilindro nuevo en la misma transacción", async () => {
    await altaCilindro({ ...ALTA, pdf: PDF }, "ana@example.com");
    expect(transaccionDeEscritura).toHaveBeenCalledTimes(1);
    expect(sqls()[2]).toContain("inventario.adjuntar_certificado_cilindro(");
    const params = consulta.mock.calls[2][1] as unknown[];
    expect(params[0]).toBe(8);
    expect(Buffer.isBuffer(params[1])).toBe(true);
    expect(params.slice(2)).toEqual(["cert.pdf", MOTIVO, "ana@example.com"]);
  });

  it("cada movimiento va a su función, y el id bigint vuelve como número", async () => {
    const base = { cilindro_id: 2, instante: INSTANTE, motivo: MOTIVO };
    expect(
      await registrarMovimientoCilindro(
        { tipo: "traslado", sitio: "cifa", ...base },
        "ana",
      ),
    ).toBe(42);
    await registrarMovimientoCilindro({ tipo: "conexion", ...base }, "ana");
    await registrarMovimientoCilindro({ tipo: "desconexion", ...base }, "ana");
    await registrarMovimientoCilindro({ tipo: "baja", ...base }, "ana");
    const llamadas = sqls().filter((s) => !s.startsWith("SET LOCAL"));
    expect(llamadas).toEqual([
      "SELECT inventario.trasladar_cilindro($1, $2, $3, $4, $5) AS movimiento_id",
      "SELECT inventario.conectar_cilindro($1, $2, $3, $4) AS movimiento_id",
      "SELECT inventario.desconectar_cilindro($1, $2, $3, $4) AS movimiento_id",
      "SELECT inventario.baja_cilindro($1, $2, $3, $4) AS movimiento_id",
    ]);
    expect(consulta.mock.calls[1][1]).toEqual([
      2,
      "cifa",
      INSTANTE,
      MOTIVO,
      "ana",
    ]);
  });

  it("anula y adjunta por sus funciones", async () => {
    expect(await anularMovimientoCilindro(7, MOTIVO, "ana")).toBe(42);
    await adjuntarCertificado(2, PDF, MOTIVO, "ana");
    const llamadas = sqls().filter((s) => !s.startsWith("SET LOCAL"));
    expect(llamadas[0]).toContain("inventario.anular_cilindro($1, $2, $3)");
    expect(llamadas[1]).toContain("inventario.adjuntar_certificado_cilindro(");
  });

  it("los proveedores, por alta_proveedor y editar_proveedor", async () => {
    const p = {
      nombre: "Gases S.A.",
      provee_cilindros: true,
      provee_repuestos: false,
      provee_mantenimiento: true,
    };
    expect(await altaProveedor(p, "ana")).toBe(4);
    await editarProveedor(4, p, "ana");
    const llamadas = sqls().filter((s) => !s.startsWith("SET LOCAL"));
    expect(llamadas[0]).toContain(
      "inventario.alta_proveedor($1, $2, $3, $4, $5)",
    );
    expect(llamadas[1]).toContain(
      "inventario.editar_proveedor($1, $2, $3, $4, $5, $6)",
    );
    expect(consulta.mock.calls[3][1]).toEqual([
      4,
      "Gases S.A.",
      true,
      false,
      true,
      "ana",
    ]);
  });
});
