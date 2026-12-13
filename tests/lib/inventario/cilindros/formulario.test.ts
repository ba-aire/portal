// El formulario de los datos de un cilindro, del alta y de la edición (data
// V33): qué falta, en orden; el pedido que va a la API; si la edición cambia
// algo; y los fabricantes que se sugieren.
import { describe, expect, it } from "vitest";
import {
  type DatosFormulario,
  datosDelCilindro,
  datosVacios,
  fabricantesConocidos,
  revisarDatos,
  sinCambios,
} from "@/lib/inventario/cilindros/formulario";
import type { Cilindro } from "@/lib/inventario/cilindros/models";

const LLENO: DatosFormulario = {
  ...datosVacios(),
  numeroCilindro: " CC-1 ",
  concentracion: "40,1",
  incertidumbre: "1",
  certificado: "CERT-9",
  certificadoEl: "2026-11-01",
  venceEl: "2028-11-01",
  valvula: "350",
  fabricante: "  ",
};

const primero = (d: DatosFormulario, o: Parameters<typeof revisarDatos>[1]) =>
  revisarDatos(d, o).requisitos.find(([ok]) => !ok)?.[1];

describe("revisarDatos", () => {
  it("vacío, lo primero que falta es el número", () => {
    expect(primero(datosVacios(), { gas: "co" })).toBe(
      "Escribí el número de cilindro.",
    );
  });

  it("completo no falta nada, y el pedido lee la coma y recorta", () => {
    const r = revisarDatos(LLENO, { gas: "co" });
    expect(r.requisitos.every(([ok]) => ok)).toBe(true);
    expect(r.pedido).toMatchObject({
      numero_cilindro: "CC-1",
      concentracion: 40.1,
      incertidumbre: 1,
      fabricante: null,
      valvula_cga: "350",
      numero_parte: null,
    });
  });

  it("el NOx solo va en un cilindro de NO", () => {
    const d = { ...LLENO, nox: "80,3", noxIncertidumbre: "1,4" };
    expect(revisarDatos(d, { gas: "co" }).pedido.nox_concentracion).toBeNull();
    expect(revisarDatos(d, { gas: "no" }).pedido).toMatchObject({
      nox_concentracion: 80.3,
      nox_incertidumbre: 1.4,
    });
  });

  it("la incertidumbre y la válvula se pueden dejar vacías si no se exigen", () => {
    const d = { ...LLENO, incertidumbre: "", valvula: "" };
    expect(primero(d, { gas: "co" })).toBe(
      "Escribí la incertidumbre de la concentración, en %.",
    );
    expect(
      primero(d, {
        gas: "co",
        exigirIncertidumbre: false,
        exigirValvula: false,
      }),
    ).toBeUndefined();
    // Escrita mal, no pasa aunque no se exija.
    expect(
      primero(
        { ...d, valvula: "35" },
        { gas: "co", exigirIncertidumbre: false, exigirValvula: false },
      ),
    ).toBe("Escribí la válvula: el número CGA de tres cifras.");
  });

  it("marca las fechas y las presiones al revés", () => {
    const r = revisarDatos(
      {
        ...LLENO,
        venceEl: "2026-11-01",
        presionLlenado: "150",
        presionMinima: "2000",
      },
      { gas: "co" },
    );
    expect(r.fechasMal).toBe(true);
    expect(r.presionesMal).toBe(true);
  });
});

const CILINDRO = {
  parameter_code: "co",
  numero_cilindro: "CC-1",
  concentracion: 40.1,
  unidad: "ppm",
  incertidumbre: 1,
  nox_concentracion: null,
  nox_incertidumbre: null,
  certificado: "CERT-9",
  certificado_el: "2026-11-01",
  vence_el: "2028-11-01",
  proveedor_id: 3,
  fabricante: "Airgas",
  valvula_cga: "350",
  presion_llenado_psig: 2000,
  presion_minima_psig: 150.5,
  volumen_ft3: null,
  numero_parte: null,
} as unknown as Cilindro;

describe("sinCambios", () => {
  it("los datos del cilindro, sin tocar, no cambian nada", () => {
    const d = datosDelCilindro(CILINDRO);
    expect(d.presionMinima).toBe("150,5");
    expect(sinCambios(d, CILINDRO)).toBe(true);
  });

  it("con un dato distinto (o el mismo número escrito con punto) sí o no", () => {
    const d = datosDelCilindro(CILINDRO);
    expect(sinCambios({ ...d, presionMinima: "150.5" }, CILINDRO)).toBe(true);
    expect(sinCambios({ ...d, fabricante: "Linde" }, CILINDRO)).toBe(false);
    expect(sinCambios({ ...d, proveedor: null }, CILINDRO)).toBe(false);
  });
});

describe("fabricantesConocidos", () => {
  it("sin repetir (sin importar mayúsculas), sin vacíos, en orden", () => {
    expect(
      fabricantesConocidos([
        { fabricante: "Praxair" },
        { fabricante: "airgas" },
        { fabricante: null },
        { fabricante: "Airgas" },
        { fabricante: " " },
      ]),
    ).toEqual(["airgas", "Praxair"]);
  });
});
