// Las vistas Detallada y Frentes de /estaciones (BAIRE-164): de dónde sale la
// curva de cada fila, qué tramos se pintan de su color, cuántas columnas toma
// la grilla de frentes y qué dice una fila según su estado.
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { ContaminantesDetallada } from "@/app/(main)/estaciones/components/detallada";
import {
  anchoRack,
  GrillaFrentes,
  repartoRacks,
} from "@/app/(main)/estaciones/components/grilla-frentes";
import { serieDeFila, soloEn } from "@/app/(main)/estaciones/components/serie";
import { tarjetasDeEstacion } from "@/lib/location/frentes";
import type { Historia, PuntoMinuto } from "@/lib/location/historia";
import type { InstrumentoVigente } from "@/lib/location/instrumentos";
import type { FullLocationData } from "@/lib/location/models";

// grilla-frentes importa los frentes, que cargan sus fuentes con next/font.
vi.mock("next/font/google", () => {
  const fuente = () => ({ variable: "", className: "" });
  return { Share_Tech_Mono: fuente, VT323: fuente, Archivo_Black: fuente };
});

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

const nox: InstrumentoVigente = {
  measurement: "nox",
  marca: "THERMO",
  modelo: "42i",
  serie: "1",
};
const bam: InstrumentoVigente = {
  measurement: "pm10",
  marca: "ECOTECH",
  modelo: "BAM1020",
  serie: "2",
};

const minuto = (
  i: number,
  valores: PuntoMinuto["valores"],
  estado: PuntoMinuto["estado"] = "ok",
): PuntoMinuto => ({
  t: new Date(AHORA.getTime() - (2 - i) * 60_000).toISOString(),
  valores,
  estado,
});

const HISTORIA: Historia = {
  minutos: {
    nox: [
      minuto(0, { no: 8, no2: 18, nox: 26 }),
      minuto(1, { no: 9, no2: 17, nox: 26 }, "calibracion"),
      minuto(2, {}, "nada"),
    ],
  },
  horas: {
    pm10: [
      { t: "2026-12-16T11:00:00.000Z", valor: 24 },
      { t: "2026-12-16T12:00:00.000Z", valor: null },
    ],
  },
};

describe("serieDeFila", () => {
  it("NOₓ: tres líneas, NO, NO₂ y NOₓ, con el estado de cada minuto", () => {
    const [t] = tarjetasDeEstacion([nox], datos());
    expect(serieDeFila(t, HISTORIA)).toEqual({
      horaria: false,
      lineas: [
        [8, 9, null],
        [18, 17, null],
        [26, 26, null],
      ],
      marcas: ["ok", "calibracion", "nada"],
    });
  });

  it("el BAM va por hora: sus últimas 24 horas", () => {
    const [t] = tarjetasDeEstacion([bam], datos());
    expect(serieDeFila(t, HISTORIA)).toEqual({
      horaria: true,
      lineas: [[24, null]],
      marcas: ["ok", "nada"],
    });
  });

  it("sin historia todavía: sin curva ni marcas", () => {
    const [t] = tarjetasDeEstacion([nox], datos());
    expect(serieDeFila(t, null).marcas).toEqual([]);
  });
});

describe("soloEn", () => {
  it("deja el tramo en ese estado y el punto que llega a él", () => {
    expect(
      soloEn([1, 2, 3, 4, 5], ["ok", "ok", "alarma", "alarma", "ok"], "alarma"),
    ).toEqual([null, 2, 3, 4, null]);
  });
});

describe("repartoRacks", () => {
  it("la mitad en el primer rack, y cada rack con al menos tres lugares", () => {
    expect(repartoRacks(1)).toEqual({ lugares: 3, racks: [1, 0] });
    expect(repartoRacks(4)).toEqual({ lugares: 3, racks: [2, 2] });
    expect(repartoRacks(6)).toEqual({ lugares: 3, racks: [3, 3] });
    expect(repartoRacks(7)).toEqual({ lugares: 4, racks: [4, 3] });
  });
});

describe("anchoRack", () => {
  it("el ancho de un frente según el alto de su lugar, más rieles y márgenes, sin pasar la mitad de la sección", () => {
    expect(anchoRack(3)).toBe(
      "min(calc((100cqh - 40px) / 3 * 2.4 + 60px), calc((100cqw - 1.5rem) / 2))",
    );
  });
});

describe("GrillaFrentes", () => {
  it("con un solo analizador, el resto de los lugares queda vacío", () => {
    const tarjetas = tarjetasDeEstacion(
      [{ measurement: "co", marca: "THERMO", modelo: "48i", serie: "1" }],
      datos({ co_mean: 0.42, co_mean_status: "k" }),
    );
    const html = renderToStaticMarkup(<GrillaFrentes tarjetas={tarjetas} />);
    expect(html.match(/md:aspect-\[12\/5\]/g)).toHaveLength(5);
    expect(html).toContain("Monóxido de carbono");
  });
});

describe("ContaminantesDetallada", () => {
  it("una fila por analizador, con su estado y el resumen de la curva", () => {
    const data = datos({
      nox_mean: 26.3,
      no_mean: 8.4,
      no2_mean: 17.9,
      nox_mean_status: "z",
      timestamps: { ...datos().timestamps, nox: AHORA },
    });
    const html = renderToStaticMarkup(
      <ContaminantesDetallada
        tarjetas={tarjetasDeEstacion([nox], data)}
        data={data}
        historia={HISTORIA}
        ahora={AHORA}
      />,
    );
    expect(html).toContain("Óxidos de nitrógeno");
    expect(html).toContain("Zero cal");
    expect(html).toContain("26,3");
    expect(html).toContain("Últimos 60 minutos: máximo 26,0, mínimo 8,0 ppb.");
  });

  it("un analizador instalado sin lecturas dice desde cuándo", () => {
    const data = datos({
      timestamps: {
        ...datos().timestamps,
        pm10: new Date(AHORA.getTime() - 12 * 60_000),
      },
    });
    const html = renderToStaticMarkup(
      <ContaminantesDetallada
        tarjetas={tarjetasDeEstacion([bam], data)}
        data={data}
        historia={null}
        ahora={AHORA}
      />,
    );
    expect(html).toContain("Sin lectura hace 12 min");
    expect(html).toContain("Últimas 24 horas: sin lecturas.");
  });
});
