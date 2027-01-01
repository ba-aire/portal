// @vitest-environment node
//
// El repositorio del inventario: lee las vistas de V22 y V32 con los filtros como
// parámetros, y escribe SOLO por las funciones de `inventario`, dentro de una
// transacción de escritura con la zona de Buenos Aires.
import { beforeEach, describe, expect, it, onTestFinished, vi } from "vitest";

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
        rol: "publica",
        instalado_desde: T,
        cadencia_seg: 5,
        rango_operativo: 1000,
        ultimo_movimiento_id: 36,
        clase: "analizador",
        mide: true,
        sitio_code: "catalinas",
        sitio_nombre: "La Boca",
        sitio_tipo: "cabina",
        ubicado_desde: T,
        estado: "midiendo",
        estado_desde: T,
      },
      {
        instrument_id: 11,
        marca: "ACOEM",
        modelo: "SERINUS40",
        serie: "33-1304",
        station_code: null,
        station_name: null,
        measurement: null,
        rol: null,
        instalado_desde: null,
        cadencia_seg: 5,
        rango_operativo: 1000,
        ultimo_movimiento_id: 35,
        clase: "analizador",
        mide: true,
        sitio_code: null,
        sitio_nombre: null,
        sitio_tipo: null,
        ubicado_desde: null,
        estado: null,
        estado_desde: null,
      },
    ];
    const r = await listarInstrumentos();
    const sql = plano(queryAiredb.mock.calls[0][0]);
    expect(sql).toContain("FROM inventario.v_instrumentos");
    expect(sql).toContain("u.anulable");
    // El estado y el rol los deduce la base (data V32): el portal los lee.
    expect(sql).toContain("v.estado");
    expect(sql).toContain("v.rol");
    expect(r[0].rol).toBe("publica");
    expect(r[0].instalado_desde).toBe(T.toISOString());
    expect(r[0].ubicado_desde).toBe(T.toISOString());
    expect(r[0].estado_desde).toBe(T.toISOString());
    expect(r[0].sitio_code).toBe("catalinas");
    expect(r[1].instalado_desde).toBeNull();
    expect(r[1].ubicado_desde).toBeNull();
    expect(r[1].estado).toBeNull();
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
        origen_rol: "publica",
        destino_rol: "prueba",
        origen_sitio_code: "cordoba",
        destino_sitio_code: "catalinas",
        estado: null,
        estado_resultante: "en_prueba",
        provocado_por: 35,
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
    const r = await listarMovimientos({ instrument_id: 14 });
    const [sql, params] = queryAiredb.mock.calls[0];
    expect(plano(sql)).toContain("FROM inventario.v_movimiento");
    expect(plano(sql)).toContain("m.instrument_id = $1");
    expect(params).toEqual([14]);
    expect(r[0].origen).toEqual({
      station_code: "cordoba",
      measurement: "nox",
      rol: "publica",
    });
    expect(r[0].destino).toEqual({
      station_code: "catalinas",
      measurement: "nox",
      rol: "prueba",
    });
    expect(r[0].estado_resultante).toBe("en_prueba");
    expect(r[0].provocado_por).toBe(35);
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
        origen_rol: null,
        destino_rol: null,
        origen_sitio_code: null,
        destino_sitio_code: null,
        estado: null,
        estado_resultante: null,
        provocado_por: null,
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
    const [m] = await listarMovimientos({ instrument_id: 14 });
    expect(m.instante).toBeNull();
    expect(m.anula_a).toBe(36);
  });
});

describe("escritura", () => {
  it("cada escritura abre una transacción en hora de Buenos Aires", async () => {
    await registrarMovimiento(
      {
        tipo: "cambio_estado",
        instrument_id: 3,
        estado: "en_mantenimiento",
        sitio: "laboratorio",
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

  it("el alta llama solo a alta_instrumento, sin cadencia: no instala", async () => {
    const id = await darDeAlta(
      {
        marca: "THERMO",
        modelo: "42i",
        serie: "X1",
        rango_operativo: null,
        instante: INSTANTE,
        motivo: "Llega de fábrica",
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
      null,
      null,
      INSTANTE,
      "Llega de fábrica",
      "a@x",
    ]);
  });

  it.each([
    [
      "midiendo",
      { estado: "midiendo", sitio: "cifa", measurement: "o3" },
      [
        3,
        "midiendo",
        "cifa",
        "o3",
        INSTANTE,
        "motivo largo",
        "a@x",
        null,
        null,
        null,
        null,
      ],
    ],
    [
      "un recambio",
      {
        estado: "midiendo",
        sitio: "cifa",
        measurement: "o3",
        saliente: {
          estado: "en_mantenimiento",
          sitio: "service_externo",
          proveedor_id: 5,
        },
      },
      [
        3,
        "midiendo",
        "cifa",
        "o3",
        INSTANTE,
        "motivo largo",
        "a@x",
        "en_mantenimiento",
        "service_externo",
        null,
        5,
      ],
    ],
    [
      "al service, con su proveedor",
      {
        estado: "en_mantenimiento",
        sitio: "service_externo",
        proveedor_id: 4,
      },
      [
        3,
        "en_mantenimiento",
        "service_externo",
        null,
        INSTANTE,
        "motivo largo",
        "a@x",
        null,
        null,
        4,
        null,
      ],
    ],
    [
      "fuera de servicio",
      { estado: "fuera_de_servicio", sitio: "cordoba" },
      [
        3,
        "fuera_de_servicio",
        "cordoba",
        null,
        INSTANTE,
        "motivo largo",
        "a@x",
        null,
        null,
        null,
        null,
      ],
    ],
  ] as const)(
    "cambiar el estado (%s) llama a inventario.cambiar_estado",
    async (_, extra, params) => {
      const id = await registrarMovimiento(
        {
          tipo: "cambio_estado",
          instrument_id: 3,
          instante: INSTANTE,
          motivo: "motivo largo",
          ...extra,
        } as Parameters<typeof registrarMovimiento>[0],
        "a@x",
      );
      expect(id).toEqual({ movimiento_id: 42, mantenimiento_id: null });
      expect(sqls()[1]).toBe(
        "SELECT inventario.cambiar_estado($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11) AS movimiento_id",
      );
      expect(consulta.mock.calls[1][1]).toEqual(params);
    },
  );

  it("la baja llama a inventario.baja", async () => {
    const id = await registrarMovimiento(
      {
        tipo: "baja",
        instrument_id: 3,
        instante: INSTANTE,
        motivo: "motivo largo",
      },
      "a@x",
    );
    expect(id).toEqual({ movimiento_id: 42, mantenimiento_id: null });
    expect(sqls()[1]).toContain("inventario.baja(");
    expect(consulta.mock.calls[1][1]).toEqual([
      3,
      INSTANTE,
      "motivo largo",
      "a@x",
    ]);
  });

  it("la salida al service abre su mantenimiento en la misma transacción", async () => {
    const original = consulta.getMockImplementation();
    // El id del mantenimiento llega como `id`; el resto, como siempre.
    consulta.mockImplementation(
      async (sql: string) =>
        (sql.includes("registrar_mantenimiento")
          ? [{ id: "9" }]
          : [{ movimiento_id: "42" }]) as { movimiento_id: string }[],
    );
    onTestFinished(() => {
      if (original) consulta.mockImplementation(original);
    });
    const lineas = [
      { repuesto_id: 4, cantidad: 2, accion: "llevar" as const, sitio: "cifa" },
    ];
    const r = await registrarMovimiento(
      {
        tipo: "cambio_estado",
        instrument_id: 3,
        estado: "en_mantenimiento",
        sitio: "service_externo",
        proveedor_id: 4,
        mantenimiento: {
          tipo: "correctivo",
          descripcion: "No enciende la lámpara",
          remito: "R-1",
          repuestos: lineas,
        },
        instante: INSTANTE,
        motivo: "motivo largo",
      } as Parameters<typeof registrarMovimiento>[0],
      "a@x",
    );
    expect(r).toEqual({ movimiento_id: 42, mantenimiento_id: 9 });
    expect(transaccionDeEscritura).toHaveBeenCalledTimes(1);
    expect(sqls()[2]).toContain("inventario.registrar_mantenimiento(");
    expect(consulta.mock.calls[2][1]).toEqual([
      "correctivo",
      3,
      "No enciende la lámpara",
      "R-1",
      42,
      JSON.stringify(lineas),
      "a@x",
    ]);
  });

  const HECHO = {
    tipo: "correctivo" as const,
    inicio: "2026-10-01T10:00:00-03:00",
    terminado: true,
    descripcion: "Cambio de lámpara",
    realizado_por: "Técnico Demo",
    proveedor_id: null,
    remito: null,
    equipos: [18],
    cilindros: [],
    repuestos: [
      {
        repuesto_id: 4,
        cantidad: 1,
        accion: "consumo" as const,
        sitio: "cifa",
      },
    ],
  };
  const conHecho = (hecho: object) =>
    registrarMovimiento(
      {
        tipo: "cambio_estado",
        instrument_id: 3,
        estado: "midiendo",
        sitio: "cordoba",
        measurement: "so2",
        hecho,
        instante: INSTANTE,
        motivo: "motivo largo",
      } as Parameters<typeof registrarMovimiento>[0],
      "a@x",
    );
  const conIds = async (fn: () => Promise<unknown>) => {
    const original = consulta.getMockImplementation();
    consulta.mockImplementation((async (sql: string) =>
      sql.includes("registrar_mantenimiento")
        ? [{ id: "9" }]
        : [{ movimiento_id: "42" }]) as unknown as typeof consulta);
    const r = await fn();
    consulta.mockImplementation(original as typeof consulta);
    return r;
  };

  it("una reparación en la estación: se abre, se mueve, y el movimiento la cierra (BAIRE-190)", async () => {
    const r = await conIds(() => conHecho(HECHO));
    expect(r).toEqual({ movimiento_id: 42, mantenimiento_id: 9 });
    expect(transaccionDeEscritura).toHaveBeenCalledTimes(1);
    // Antes del movimiento: la base la ubica donde estaba el equipo.
    expect(sqls()[1]).toContain("inventario.registrar_mantenimiento(");
    expect(consulta.mock.calls[1][1]).toEqual([
      "correctivo",
      3,
      HECHO.inicio,
      null,
      "Cambio de lámpara",
      "Técnico Demo",
      null,
      null,
      [18],
      null,
      null,
      "a@x",
    ]);
    expect(sqls()[2]).toContain("inventario.cambiar_estado(");
    expect(sqls()[3]).toContain("inventario.cerrar_mantenimiento(");
    expect(consulta.mock.calls[3][1]).toEqual([
      9,
      INSTANTE,
      "Técnico Demo",
      42,
      JSON.stringify(HECHO.repuestos),
      "a@x",
    ]);
  });

  it("si no terminó, queda abierta, con sus repuestos", async () => {
    await conIds(() => conHecho({ ...HECHO, terminado: false }));
    expect(sqls()).toHaveLength(3);
    expect((consulta.mock.calls[1][1] as unknown[])[10]).toBe(
      JSON.stringify(HECHO.repuestos),
    );
  });

  it("una configuración se cierra sola: es un instante", async () => {
    await conIds(() => conHecho({ ...HECHO, tipo: "configuracion" }));
    expect(sqls()).toHaveLength(3);
    expect((consulta.mock.calls[1][1] as unknown[])[3]).toBe(HECHO.inicio);
  });

  it("la vuelta cierra el mantenimiento con el mismo instante y el movimiento", async () => {
    const lineas = [
      {
        repuesto_id: 4,
        cantidad: 2,
        accion: "consumo" as const,
        sitio: "service_externo",
      },
    ];
    const r = await registrarMovimiento(
      {
        tipo: "cambio_estado",
        instrument_id: 3,
        estado: "midiendo",
        sitio: "cifa",
        measurement: "o3",
        cierre: {
          mantenimiento_id: 9,
          trabajo: "Se cambió la lámpara",
          realizado_por: "Service Sur",
          repuestos: lineas,
        },
        instante: INSTANTE,
        motivo: "motivo largo",
      } as Parameters<typeof registrarMovimiento>[0],
      "a@x",
    );
    expect(r).toEqual({ movimiento_id: 42, mantenimiento_id: 9 });
    expect(sqls()[2]).toContain("inventario.cerrar_mantenimiento(");
    expect(consulta.mock.calls[2][1]).toEqual([
      9,
      INSTANTE,
      "Se cambió la lámpara",
      "Service Sur",
      42,
      JSON.stringify(lineas),
      "a@x",
    ]);
  });

  it("montar una bomba llama a inventario.montar_bomba", async () => {
    const r = await registrarMovimiento(
      {
        tipo: "montar_bomba",
        instrument_id: 20,
        equipo_id: 3,
        instante: INSTANTE,
        motivo: "motivo largo",
      },
      "a@x",
    );
    expect(r).toEqual({ movimiento_id: 42, mantenimiento_id: null });
    expect(sqls()[1]).toContain("inventario.montar_bomba(");
    expect(consulta.mock.calls[1][1]).toEqual([
      20,
      3,
      INSTANTE,
      "motivo largo",
      "a@x",
    ]);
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
        instante: INSTANTE,
        motivo: "Llega de fábrica",
      },
      "a@x",
    );
    for (const s of sqls()) {
      expect(s).not.toMatch(/\b(INSERT|UPDATE|DELETE)\b/i);
    }
  });
});
