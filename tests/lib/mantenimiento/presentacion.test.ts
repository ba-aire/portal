import { describe, expect, it } from "vitest";
import type { Movimiento } from "@/lib/inventario/models";
import { detalleMovimiento } from "@/lib/inventario/presentacion";
import type {
  Mantenimiento,
  RepuestoDelMantenimiento,
} from "@/lib/mantenimiento/models";
import {
  diasDesde,
  estadoDe,
  FILTRO_INICIAL,
  faltaResolver,
  filtrarMantenimientos,
  historiaDelEquipo,
  lineasDeResolucion,
  pendientesDe,
  queSeMantuvo,
  resolucionInicial,
  textoDuracion,
  textoHace,
  textoLleva,
  ultimoMantenimiento,
} from "@/lib/mantenimiento/presentacion";

const mant = (m: Partial<Mantenimiento> = {}): Mantenimiento => ({
  mantenimiento_id: 1,
  tipo: "correctivo",
  tipo_nombre: "Correctivo",
  instrument_id: 6,
  marca: "THERMO",
  modelo: "48i",
  serie: "1212",
  clase: "analizador",
  sitio_code: "service",
  sitio_nombre: "Service externo",
  sitio_tipo: "service_externo",
  station_code: null,
  inicio: "2026-11-01T13:00:00.000Z",
  fin: null,
  abierto: true,
  anulado: false,
  descripcion: "No enciende la lámpara",
  trabajo: null,
  realizado_por: null,
  proveedor_id: 2,
  proveedor: "Service Sur",
  remito: "R-0001",
  movimiento_salida_id: null,
  movimiento_vuelta_id: null,
  dias: 12,
  equipos: [],
  cilindros: [],
  repuestos: [],
  repuestos_pendientes: 0,
  documentos: [],
  registrado_por: "ana",
  registrado_en: "2026-11-01T13:05:00.000Z",
  cerrado_por: null,
  cerrado_en: null,
  anulado_por: null,
  anulado_en: null,
  motivo_anulacion: null,
  reaperturas: 0,
  ...m,
});

const mov = (m: Partial<Movimiento> = {}): Movimiento => ({
  movimiento_id: 10,
  tipo: "retiro",
  instrument_id: 6,
  marca: "THERMO",
  modelo: "48i",
  serie: "1212",
  instante: "2026-11-01T13:00:00.000Z",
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
  cadencia_seg: null,
  rango_operativo: null,
  anula_a: null,
  motivo: "m",
  registrado_por: "ana",
  registrado_en: "2026-11-01T13:00:00.000Z",
  procedencia: "portal",
  anulado: false,
  anulable: true,
  ...m,
});

const repuesto = (
  r: Partial<RepuestoDelMantenimiento> = {},
): RepuestoDelMantenimiento => ({
  repuesto_id: 4,
  marca: "Thermo",
  numero_parte: "4119",
  descripcion: "Lámpara UV",
  unidad: "unidad",
  consumidos: 0,
  llevados: 3,
  devueltos: 0,
  pendientes: 3,
  ...r,
});

describe("cómo se nombra", () => {
  it("el estado: anulado gana a abierto", () => {
    expect(estadoDe(mant())).toBe("abierto");
    expect(estadoDe(mant({ abierto: false }))).toBe("cerrado");
    expect(estadoDe(mant({ anulado: true }))).toBe("anulado");
  });

  it("qué se mantuvo: el equipo o el sitio", () => {
    expect(queSeMantuvo(mant())).toBe("THERMO 48i · N.º 1212");
    expect(
      queSeMantuvo(
        mant({
          instrument_id: null,
          marca: null,
          modelo: null,
          serie: null,
          sitio_code: "catalinas",
          sitio_nombre: "La Boca",
          sitio_tipo: "cabina",
        }),
      ),
    ).toBe("Estación La Boca");
  });

  it("la duración: lo abierto lleva, lo cerrado duró, la configuración es un instante", () => {
    expect(textoDuracion(mant())).toBe("Lleva 12 días");
    expect(textoDuracion(mant({ dias: 0 }))).toBe("Desde hoy");
    expect(textoDuracion(mant({ abierto: false, dias: 1 }))).toBe("1 día");
    expect(textoDuracion(mant({ abierto: false, dias: 0 }))).toBe("En el día");
    expect(textoDuracion(mant({ tipo: "configuracion" }))).toBe(
      "En el momento",
    );
    expect(textoLleva(1)).toBe("Lleva 1 día");
  });

  it("los días se cuentan en días de Buenos Aires", () => {
    // 01:00 UTC del 2 es 22:00 del 1 en Buenos Aires: el mismo día.
    expect(
      diasDesde("2026-12-01T13:00:00Z", new Date("2026-12-02T01:00:00Z")),
    ).toBe(0);
    expect(
      diasDesde("2026-12-01T13:00:00Z", new Date("2026-12-02T04:00:00Z")),
    ).toBe(1);
  });
});

describe("filtrarMantenimientos", () => {
  const lista = [
    mant({ mantenimiento_id: 1 }),
    mant({
      mantenimiento_id: 2,
      tipo: "preventivo",
      abierto: false,
      descripcion: "Cambio de filtros",
      proveedor: null,
      remito: null,
      sitio_code: "catalinas",
      sitio_nombre: "La Boca",
    }),
  ];
  const ids = (f: Partial<typeof FILTRO_INICIAL>) =>
    filtrarMantenimientos(lista, { ...FILTRO_INICIAL, ...f }).map(
      (m) => m.mantenimiento_id,
    );

  it("sin filtros, todos", () => expect(ids({})).toEqual([1, 2]));
  it("por tipo, sitio y estado", () => {
    expect(ids({ tipo: "preventivo" })).toEqual([2]);
    expect(ids({ sitio: "service" })).toEqual([1]);
    expect(ids({ estado: "abierto" })).toEqual([1]);
  });
  it("el texto, sin acentos ni mayúsculas, en proveedor, descripción y remito", () => {
    expect(ids({ texto: "service sur" })).toEqual([1]);
    expect(ids({ texto: "FILTROS" })).toEqual([2]);
    expect(ids({ texto: "r-0001" })).toEqual([1]);
    expect(ids({ texto: "lampara" })).toEqual([1]);
  });
});

describe("lo que se llevó", () => {
  const pendientes = pendientesDe([
    repuesto(),
    repuesto({ repuesto_id: 5, pendientes: 0 }),
  ]);

  it("solo cuentan los que tienen algo pendiente", () => {
    expect(pendientes.map((r) => r.repuesto_id)).toEqual([4]);
  });

  it("al principio, todo se usó", () => {
    const r = resolucionInicial(pendientes, "");
    expect(r[4]).toEqual({ usados: 3, devueltos: 0, sitio: "" });
    expect(faltaResolver(pendientes, r)).toBeNull();
  });

  it("lo usado y lo devuelto tienen que sumar lo pendiente", () => {
    expect(
      faltaResolver(pendientes, {
        4: { usados: 1, devueltos: 1, sitio: "cifa" },
      }),
    ).toMatch(/quedan 3 llevados/);
  });

  it("lo devuelto necesita a dónde", () => {
    expect(
      faltaResolver(pendientes, { 4: { usados: 1, devueltos: 2, sitio: "" } }),
    ).toMatch(/a dónde volvió/);
  });

  it("las líneas: lo usado se consume donde está, lo devuelto vuelve", () => {
    expect(
      lineasDeResolucion(
        pendientes,
        { 4: { usados: 1, devueltos: 2, sitio: "cifa" } },
        "service",
      ),
    ).toEqual([
      { repuesto_id: 4, cantidad: 1, accion: "consumo", sitio: "service" },
      { repuesto_id: 4, cantidad: 2, accion: "devolver", sitio: "cifa" },
    ]);
  });
});

describe("historiaDelEquipo", () => {
  // El log viene del más nuevo al más viejo.
  const vuelta = mov({
    movimiento_id: 12,
    tipo: "instalacion",
    instante: "2026-11-20T13:00:00.000Z",
  });
  const salida = mov({
    movimiento_id: 11,
    tipo: "retiro",
    instante: "2026-11-05T13:00:00.000Z",
  });
  const alta = mov({
    movimiento_id: 1,
    tipo: "alta",
    instante: null,
    registrado_en: "2026-01-01T13:00:00.000Z",
  });
  const orden = (h: ReturnType<typeof historiaDelEquipo>) =>
    h.map((e) =>
      e.tipo === "movimiento"
        ? `#${e.movimiento.movimiento_id}`
        : `M${e.mantenimiento.mantenimiento_id}`,
    );

  it("un mantenimiento va arriba de la salida que lo abrió", () => {
    const h = historiaDelEquipo(
      [vuelta, salida, alta],
      [mant({ mantenimiento_id: 7, movimiento_salida_id: 11 })],
    );
    expect(orden(h)).toEqual(["#12", "M7", "#11", "#1"]);
  });

  it("sin salida, arriba del primer movimiento que no sea posterior a su inicio", () => {
    const h = historiaDelEquipo(
      [vuelta, salida, alta],
      [
        mant({ mantenimiento_id: 8, inicio: "2026-11-25T13:00:00.000Z" }),
        mant({ mantenimiento_id: 9, inicio: "2026-11-10T13:00:00.000Z" }),
      ],
    );
    expect(orden(h)).toEqual(["M8", "#12", "M9", "#11", "#1"]);
  });

  it("dos en el mismo lugar: el más nuevo arriba", () => {
    const h = historiaDelEquipo(
      [salida],
      [
        mant({ mantenimiento_id: 2, inicio: "2026-11-06T13:00:00.000Z" }),
        mant({ mantenimiento_id: 3, inicio: "2026-11-07T13:00:00.000Z" }),
      ],
    );
    expect(orden(h)).toEqual(["M3", "M2", "#11"]);
  });

  it("anterior a todo el log, al final", () => {
    const h = historiaDelEquipo(
      [salida],
      [mant({ mantenimiento_id: 4, inicio: "2025-01-01T13:00:00.000Z" })],
    );
    expect(orden(h)).toEqual(["#11", "M4"]);
  });
});

describe("las bombas en el detalle del movimiento", () => {
  it("dice en qué equipo quedó montada o de cuál se desmontó", () => {
    expect(
      detalleMovimiento(
        mov({
          tipo: "instalacion",
          destino: { station_code: "catalinas", measurement: null, rol: "uso" },
          destino_montado_en: "Thermo 42i · N.º 7",
        }),
      ),
    ).toMatch(/montada en el Thermo 42i · N\.º 7$/);
    expect(
      detalleMovimiento(
        mov({
          tipo: "retiro",
          origen_montado_en: "Thermo 42i · N.º 7",
          destino_sitio: "cifa",
          origen_sitio: "catalinas",
        }),
      ),
    ).toMatch(/desmontada del Thermo 42i · N\.º 7$/);
  });
});

describe("textoHace", () => {
  const ahora = new Date("2026-12-26T15:00:00Z");
  it.each([
    ["2026-12-26T12:00:00Z", "hoy"],
    // 23:30 del 25 en Buenos Aires: ayer, aunque en UTC ya sea el 26.
    ["2026-12-26T02:30:00Z", "ayer"],
    ["2026-12-10T13:00:00Z", "hace 16 días"],
    ["2026-09-14T14:20:00Z", "hace 3 meses"],
    ["2024-03-11T15:00:00Z", "hace 2 años y 9 meses"],
  ])("%s: %s", (iso, texto) => {
    expect(textoHace(iso, ahora)).toBe(texto);
  });
});

describe("ultimoMantenimiento", () => {
  const viejo = mant({
    mantenimiento_id: 1,
    inicio: "2026-01-01T12:00:00Z",
    abierto: false,
  });
  const nuevo = mant({
    mantenimiento_id: 2,
    inicio: "2026-06-01T12:00:00Z",
    abierto: false,
  });
  it("es el que empezó último, venga en el orden que venga", () => {
    expect(ultimoMantenimiento([viejo, nuevo])?.mantenimiento_id).toBe(2);
    expect(ultimoMantenimiento([nuevo, viejo])?.mantenimiento_id).toBe(2);
  });
  it("el abierto gana aunque haya uno posterior", () => {
    expect(
      ultimoMantenimiento([{ ...viejo, abierto: true }, nuevo])
        ?.mantenimiento_id,
    ).toBe(1);
  });
  it("los anulados no cuentan", () => {
    expect(
      ultimoMantenimiento([viejo, { ...nuevo, anulado: true }])
        ?.mantenimiento_id,
    ).toBe(1);
    expect(ultimoMantenimiento([{ ...nuevo, anulado: true }])).toBeNull();
  });
});
