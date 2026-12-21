// La vista Compacta de /estaciones (BAIRE-164): cómo se reparten las tarjetas
// según los equipos de la estación, el punto cardinal del viento y qué dice
// una tarjeta según su estado.
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import {
  anchoTarjeta,
  ContaminantesCompacta,
  cardinal,
  estadoAnormal,
  grillaCompacta,
  TiraMeteorologica,
  tarjetasPorLectura,
} from "@/app/(main)/estaciones/components/compacta";
import {
  minutosQueEntran,
  textoMarca,
  topeRedondo,
} from "@/app/(main)/estaciones/components/curva-tarjeta";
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

describe("la curva de la tarjeta (2026-12-21)", () => {
  it("60 minutos si entran a 3 px cada uno; si no 30; si no 20", () => {
    expect(minutosQueEntran(228)).toBe(60);
    expect(minutosQueEntran(180)).toBe(60);
    expect(minutosQueEntran(120)).toBe(30);
    expect(minutosQueEntran(60)).toBe(20);
  });

  it("el tope del eje es un número redondo que no queda debajo del máximo", () => {
    expect(topeRedondo(17.3)).toBe(20);
    expect(topeRedondo(41)).toBe(50);
    expect(topeRedondo(0.58)).toBe(1);
    expect(topeRedondo(0.42)).toBe(0.5);
    expect(topeRedondo(2.4)).toBe(2.5);
    expect(topeRedondo(20)).toBe(20);
    expect(topeRedondo(0)).toBe(1);
  });

  it("las marcas del eje con coma y sin ceros de más", () => {
    expect(textoMarca(0.5)).toBe("0,5");
    expect(textoMarca(12.5)).toBe("12,5");
    expect(textoMarca(20)).toBe("20");
  });
});

describe("el estado en la tarjeta", () => {
  it("OK no se dice; alarma, calibración y mantenimiento sí", () => {
    expect(estadoAnormal("k")).toBe(false);
    expect(estadoAnormal("v")).toBe(false);
    expect(estadoAnormal(null)).toBe(false);
    for (const s of ["a", "c", "z", "s", "m"])
      expect(estadoAnormal(s)).toBe(true);
  });

  it("el nombre lleva el código entre paréntesis, y PM₂.₅ no repite su «2.5»", () => {
    const html = renderToStaticMarkup(
      <ContaminantesCompacta
        data={datos({
          co_mean: 0.42,
          co_mean_status: "k",
          pm25_mean: 11,
          pm25_mean_status: "k",
        })}
        instrumentos={[]}
        ahora={AHORA}
      />,
    );
    expect(html).toContain("Monóxido de carbono");
    expect(html).not.toContain("OK");
    // El nombre entero queda en el aria-label; el que se ve, sin el «2.5».
    expect(html).toContain(">Material particulado</span>");
    expect(html).not.toContain(">Material particulado 2.5<");
  });
});
