// La vista Compacta de /estaciones (BAIRE-164): cómo se reparten las tarjetas
// según los equipos de la estación, el punto cardinal del viento y qué dice
// una tarjeta según su estado.
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import {
  ContaminantesCompacta,
  cardinal,
  disposicion,
  TiraMeteorologica,
} from "@/app/(main)/estaciones/components/compacta";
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

describe("disposicion", () => {
  it("la estación completa: NOₓ en tres cuartos arriba, cuatro abajo", () => {
    expect(disposicion(["nox", "co", "o3", "so2", "pm10", "pm25"])).toEqual({
      filas: 2,
      spans: [45, 15, 15, 15, 15, 15],
    });
  });

  it("NOₓ con dos más va en una fila, sin una tarjeta sola abajo", () => {
    expect(disposicion(["nox", "co", "pm10"])).toEqual({
      filas: 1,
      spans: [30, 15, 15],
    });
  });

  it("NOₓ con tres más: la segunda fila se reparte entre los dos que quedan", () => {
    expect(disposicion(["nox", "co", "o3", "pm10"])).toEqual({
      filas: 2,
      spans: [45, 15, 30, 30],
    });
  });

  it("sin NOₓ: hasta tres en una fila, más en dos", () => {
    expect(disposicion(["co", "o3"])).toEqual({ filas: 1, spans: [30, 30] });
    expect(disposicion(["co", "o3", "so2", "pm10", "pm25"])).toEqual({
      filas: 2,
      spans: [20, 20, 20, 30, 30],
    });
  });

  it("cada fila suma las 60 columnas", () => {
    for (const n of [1, 2, 3, 4, 5, 6]) {
      const ms = ["nox", "co", "o3", "so2", "pm10", "pm25"].slice(0, n);
      const { spans } = disposicion(ms);
      expect(spans.reduce((a, b) => a + b, 0)).toBe(60 * disposicion(ms).filas);
    }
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
