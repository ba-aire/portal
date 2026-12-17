// La vista Compacta de /estaciones (BAIRE-164): cómo se reparten las tarjetas
// según los equipos de la estación, el punto cardinal del viento y qué dice
// una tarjeta según su estado.
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import {
  anchoTarjeta,
  ContaminantesCompacta,
  cardinal,
  grillaCompacta,
  TiraMeteorologica,
  tarjetasPorLectura,
} from "@/app/(main)/estaciones/components/compacta";
import { tarjetasDeEstacion } from "@/lib/location/frentes";
import type { InstrumentoVigente } from "@/lib/location/instrumentos";
import type { FullLocationData } from "@/lib/location/models";

const AHORA = new Date("2026-12-16T13:00:00.000Z");

function datos(parcial: Partial<FullLocationData> = {}): FullLocationData {
  return {
    location: "centenario",
    timestamps: {
      co: null,
      nox: null,
      o3: null,
      so2: null,
      pm10: null,
      pm25: null,
      meteo: null,
    },
    latest_time: AHORA,
    ...parcial,
  } as FullLocationData;
}

const o3: InstrumentoVigente = {
  measurement: "o3",
  marca: "THERMO",
  modelo: "49iQ",
  serie: "1",
};

describe("grillaCompacta", () => {
  it("cuatro columnas siempre: todas las estaciones con tarjetas del mismo tamaño", () => {
    expect(grillaCompacta(6)).toEqual({ columnas: 4, filas: 2 });
    expect(grillaCompacta(8)).toEqual({ columnas: 4, filas: 2 });
  });

  it("con pocas tarjetas la grilla no cambia: no se estiran", () => {
    expect(grillaCompacta(1)).toEqual({ columnas: 4, filas: 2 });
    expect(grillaCompacta(3)).toEqual({ columnas: 4, filas: 2 });
  });

  it("más de ocho agregan filas", () => {
    expect(grillaCompacta(9)).toEqual({ columnas: 4, filas: 3 });
  });
});

describe("tarjetasPorLectura", () => {
  it("el analizador de NOₓ da tres tarjetas, cada una con su nombre", () => {
    const tarjetas = tarjetasPorLectura(
      tarjetasDeEstacion(
        [{ measurement: "nox", marca: "THERMO", modelo: "42i", serie: "2" }],
        datos({ no_mean: 8.4, no2_mean: 17.9, nox_mean: 26.3 }),
      ),
    );
    expect(tarjetas.map((t) => [t.lectura.parametro, t.nombre])).toEqual([
      ["NO", "Monóxido de nitrógeno"],
      ["NO₂", "Dióxido de nitrógeno"],
      ["NOₓ", "Óxidos de nitrógeno"],
    ]);
  });
});

describe("cardinal", () => {
  it.each([
    [0, "N"],
    [80, "E"],
    [135, "SE"],
    [200, "S"],
    [270, "O"],
    [350, "N"],
    [-10, "N"],
  ])("%i° → %s", (grados, punto) => {
    expect(cardinal(grados)).toBe(punto);
  });
});

describe("ContaminantesCompacta", () => {
  it("un equipo instalado que no transmite queda, con el tiempo sin lectura", () => {
    const html = renderToStaticMarkup(
      <ContaminantesCompacta
        data={datos({
          timestamps: {
            co: null,
            nox: null,
            o3: new Date("2026-12-16T12:48:00.000Z"),
            so2: null,
            pm10: null,
            pm25: null,
            meteo: null,
          },
        })}
        instrumentos={[o3]}
        ahora={AHORA}
      />,
    );
    expect(html).toContain("Sin lectura hace 12 min");
    expect(html).toContain("s/d");
  });

  it("calibración y alarma dicen su estado", () => {
    const html = renderToStaticMarkup(
      <ContaminantesCompacta
        data={datos({
          so2_mean: 1.6,
          so2_mean_status: "z",
          pm25_mean: 11,
          pm25_mean_status: "a",
        })}
        instrumentos={[]}
        ahora={AHORA}
      />,
    );
    expect(html).toContain("Zero cal");
    expect(html).toContain("Alarma equipo");
  });

  it("sin equipos ni lecturas lo dice, en vez de dejar la sección vacía", () => {
    const html = renderToStaticMarkup(
      <ContaminantesCompacta data={datos()} instrumentos={[]} ahora={AHORA} />,
    );
    expect(html).toContain("No llegan lecturas");
  });
});

describe("TiraMeteorologica", () => {
  it("la dirección del viento lleva grados y punto cardinal; sin dato, sin unidad", () => {
    const html = renderToStaticMarkup(
      <TiraMeteorologica data={datos({ dv_mean: 80, temp_mean: null })} />,
    );
    expect(html).toContain("80°");
    expect(html).toContain("E");
    expect(html).not.toContain("°C");
  });
});

describe("anchoTarjeta", () => {
  it("el menor entre el ancho de la columna y el que deja el alto a 1,6 : 1, entre el mínimo y el máximo de la franja", () => {
    expect(anchoTarjeta(4, 2)).toBe(
      "clamp(var(--tarjeta-min), min(calc((100cqw - 36px) / 4), calc((calc(100cqh - 100px - min((100cqw - 7 * var(--meteo-gap)) / 8, var(--meteo-max)) / 1.6) - 12px) / 2 * 1.6)), var(--tarjeta-max))",
    );
  });
});
