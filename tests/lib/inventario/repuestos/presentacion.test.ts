import { describe, expect, it } from "vitest";
import type {
  MovimientoStock,
  Repuesto,
} from "@/lib/inventario/repuestos/models";
import {
  conUnidad,
  detalleMovimientoStock,
  efectoMovimientoStock,
  filtrarRepuestos,
  formatearCantidad,
  GENERICOS,
  nombreDeSitio,
  origenesDeTraslado,
  stockEn,
} from "@/lib/inventario/repuestos/presentacion";

const stock = (sitio_code: string, cantidad: number) => ({
  sitio_code,
  sitio_nombre: sitio_code === "catalinas" ? "La Boca" : "CIFA",
  sitio_tipo: "cabina",
  cantidad,
  ultimo_movimiento: "2026-11-10T13:00:00.000Z",
});

const repuesto = (r: Partial<Repuesto> = {}): Repuesto => ({
  repuesto_id: 1,
  marca: "Met One",
  numero_parte: "460130",
  descripcion: "Cinta de filtro del BAM 1020",
  unidad: "rollo",
  modelos: ["METONE BAM1020"],
  model_ids: [7],
  cantidad_total: 4,
  stock: [stock("catalinas", 1), stock("cifa", 3)],
  ...r,
});

const movimiento = (m: Partial<MovimientoStock> = {}): MovimientoStock => ({
  movimiento_id: 5,
  tipo: "ingreso",
  repuesto_id: 1,
  cantidad: 2,
  instante: "2026-11-10T13:00:00.000Z",
  origen_sitio_code: null,
  origen_sitio_nombre: null,
  destino_sitio_code: "catalinas",
  destino_sitio_nombre: "La Boca",
  proveedor: null,
  anula_a: null,
  motivo: "Compra",
  registrado_por: "ana",
  registrado_en: "2026-11-10T14:00:00.000Z",
  procedencia: "portal",
  anulado: false,
  anulable: true,
  mantenimiento_id: null,
  ...m,
});

describe("cantidades y unidades", () => {
  it("coma decimal, sin ceros de más", () => {
    expect(formatearCantidad(2)).toBe("2");
    expect(formatearCantidad(1.5)).toBe("1,5");
    expect(formatearCantidad(0.125)).toBe("0,125");
  });

  it("la unidad en plural cuando hace falta", () => {
    expect(conUnidad(1, "rollo")).toBe("1 rollo");
    expect(conUnidad(2, "rollo")).toBe("2 rollos");
    expect(conUnidad(3, "unidad")).toBe("3 unidades");
    expect(conUnidad(0, "caja")).toBe("0 cajas");
    expect(conUnidad(1.5, "metro")).toBe("1,5 metros");
  });

  it("una abreviatura o una palabra terminada en s quedan igual", () => {
    expect(conUnidad(2, "m")).toBe("2 m");
    expect(conUnidad(2, "kg")).toBe("2 kg");
    expect(conUnidad(2, "u.")).toBe("2 u.");
    expect(conUnidad(2, "juegos")).toBe("2 juegos");
  });
});

describe("stock", () => {
  it("lo que hay en un sitio, o 0", () => {
    expect(stockEn(repuesto(), "cifa")).toBe(3);
    expect(stockEn(repuesto(), "centenario")).toBe(0);
  });

  it("se traslada solo desde un sitio con stock", () => {
    const r = repuesto({ stock: [stock("catalinas", 0), stock("cifa", 3)] });
    expect(origenesDeTraslado(r).map((s) => s.sitio_code)).toEqual(["cifa"]);
  });

  it("una cabina se nombra como estación", () => {
    expect(nombreDeSitio(stock("cifa", 1))).toBe("Estación CIFA");
    expect(
      nombreDeSitio({ sitio_nombre: "Service externo", sitio_tipo: "externo" }),
    ).toBe("Service externo");
  });
});

describe("el libro", () => {
  it("cada tipo en una línea", () => {
    expect(
      detalleMovimientoStock(
        movimiento({ proveedor: "Distribuidora X" }),
        "rollo",
      ),
    ).toBe("2 rollos en La Boca, de Distribuidora X");
    expect(detalleMovimientoStock(movimiento(), "rollo")).toBe(
      "2 rollos en La Boca",
    );
    const traslado = movimiento({
      tipo: "traslado",
      origen_sitio_code: "cifa",
      origen_sitio_nombre: "CIFA",
    });
    expect(detalleMovimientoStock(traslado, "rollo")).toBe(
      "2 rollos, CIFA → La Boca",
    );
    const consumo = movimiento({
      tipo: "consumo",
      cantidad: 1,
      origen_sitio_code: "cifa",
      origen_sitio_nombre: "CIFA",
      destino_sitio_code: null,
      destino_sitio_nombre: null,
    });
    expect(detalleMovimientoStock(consumo, "rollo")).toBe("1 rollo de CIFA");
    expect(
      detalleMovimientoStock(
        movimiento({ tipo: "anulacion", cantidad: null, anula_a: 3 }),
        "rollo",
      ),
    ).toBe("anula el #3");
  });

  it("un ajuste dice si el conteo encontró de más o de menos", () => {
    expect(
      detalleMovimientoStock(
        movimiento({ tipo: "ajuste", cantidad: 1 }),
        "rollo",
      ),
    ).toBe("en La Boca: el conteo encontró 1 rollo de más");
    expect(
      detalleMovimientoStock(
        movimiento({
          tipo: "ajuste",
          origen_sitio_code: "cifa",
          origen_sitio_nombre: "CIFA",
          destino_sitio_code: null,
          destino_sitio_nombre: null,
        }),
        "rollo",
      ),
    ).toBe("en CIFA: el conteo encontró 2 rollos de menos");
  });

  it("el efecto: sale del origen, entra en el destino", () => {
    const traslado = movimiento({
      tipo: "traslado",
      origen_sitio_code: "cifa",
      origen_sitio_nombre: "CIFA",
    });
    expect(efectoMovimientoStock(traslado)).toEqual([
      { sitio: "CIFA", delta: -2 },
      { sitio: "La Boca", delta: 2 },
    ]);
    expect(efectoMovimientoStock(movimiento())).toEqual([
      { sitio: "La Boca", delta: 2 },
    ]);
  });

  it("una anulación o un movimiento anulado no cambian nada", () => {
    expect(efectoMovimientoStock(movimiento({ anulado: true }))).toEqual([]);
    expect(
      efectoMovimientoStock(
        movimiento({ tipo: "anulacion", cantidad: null, anula_a: 5 }),
      ),
    ).toEqual([]);
  });
});

describe("filtrarRepuestos", () => {
  const cinta = repuesto();
  const filtro = repuesto({
    repuesto_id: 2,
    marca: "Pall",
    numero_parte: "R2PJ047",
    descripcion: "Filtro de teflón",
    modelos: [],
    model_ids: [],
    cantidad_total: 0,
    stock: [],
  });
  const lampara = repuesto({
    repuesto_id: 3,
    marca: "Thermo",
    numero_parte: "4119",
    descripcion: "Lámpara UV",
    modelos: ["THERMO 49i"],
    model_ids: [9],
    stock: [stock("catalinas", 2)],
  });
  const todos = [cinta, filtro, lampara];
  const sin = { texto: "", modelo: null, sitio: null, stock: "todos" } as const;
  const ids = (l: Repuesto[]) => l.map((r) => r.repuesto_id);

  it("el texto busca en marca, parte y descripción, sin acentos", () => {
    expect(ids(filtrarRepuestos(todos, { ...sin, texto: "teflon" }))).toEqual([
      2,
    ]);
    expect(ids(filtrarRepuestos(todos, { ...sin, texto: "LAMPARA" }))).toEqual([
      3,
    ]);
    expect(ids(filtrarRepuestos(todos, { ...sin, texto: "4601" }))).toEqual([
      1,
    ]);
  });

  it("un modelo trae también los genéricos", () => {
    expect(ids(filtrarRepuestos(todos, { ...sin, modelo: "9" }))).toEqual([
      2, 3,
    ]);
    expect(ids(filtrarRepuestos(todos, { ...sin, modelo: GENERICOS }))).toEqual(
      [2],
    );
  });

  it("por sitio, solo los que tienen stock ahí; y con o sin stock", () => {
    expect(ids(filtrarRepuestos(todos, { ...sin, sitio: "cifa" }))).toEqual([
      1,
    ]);
    expect(
      ids(filtrarRepuestos(todos, { ...sin, stock: "sin_stock" })),
    ).toEqual([2]);
    expect(
      ids(filtrarRepuestos(todos, { ...sin, stock: "con_stock" })),
    ).toEqual([1, 3]);
  });
});
