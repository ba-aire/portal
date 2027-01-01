import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { FrenteAnalizador } from "@/app/(main)/estaciones/components/frentes/frente-analizador";
import type { Lectura, TarjetaAnalizador } from "@/lib/location/frentes";

// Sin las descargas de next/font: acá no se dibuja, se mira el largo calculado.
const so2 = (valor: number | null): Lectura => ({
  codigo: "so2",
  parametro: "SO₂",
  unidad: "ppb",
  decimales: 1,
  valor,
});

function largos(clave: string | null, lecturas: Lectura[]) {
  const t: TarjetaAnalizador = {
    measurement: "so2",
    clave,
    instrumento: null,
    lecturas,
    estado: "ok",
    status: "k",
    modo: "SAMPLE",
    hora: new Date("2026-12-31T12:00:00Z"),
    ultima: null,
  };
  const html = renderToStaticMarkup(<FrenteAnalizador t={t} />);
  const em = (v: string) =>
    Number(new RegExp(`--em-${v}:([\\d.]+)`).exec(html)?.[1]);
  return { valor: em("v"), rotulo: em("p"), unidad: em("u") };
}

// La hoja achica el número con estos largos: si uno falta o es cero, el tamaño
// no se calcula y la unidad vuelve a quedar cortada (BAIRE-181).
describe("el largo de los textos de la pantalla", () => {
  it.each([["TELEDYNE_T100u"], [null], ["THERMO_48i"]])(
    "crece con los dígitos del valor (%s)",
    (clave) => {
      const corto = largos(clave, [so2(12.4)]);
      const largo = largos(clave, [so2(1204.5)]);
      expect(corto.valor).toBeGreaterThan(0);
      expect(largo.valor).toBeGreaterThan(corto.valor);
      expect(corto.rotulo).toBeGreaterThan(0);
      expect(corto.unidad).toBeGreaterThan(0);
    },
  );

  it("sin lectura también se calcula", () => {
    expect(largos("TELEDYNE_T100u", [so2(null)]).valor).toBeGreaterThan(0);
  });

  it("con varias filas decide la más larga", () => {
    const filas = largos(null, [so2(9.4), so2(1620.6), so2(22.5)]);
    expect(filas.valor).toBe(largos(null, [so2(1620.6)]).valor);
  });
});
