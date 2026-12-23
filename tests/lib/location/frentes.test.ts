// @vitest-environment node
//
// Qué tarjeta de analizador sale para cada measurement de /estaciones
// (BAIRE-93): el cruce de las estadías vigentes con la última lectura, y el
// estado que muestra el frente según el status crudo de bronze.
import { describe, expect, it } from "vitest";
import { estadoDeStatus, tarjetasDeEstacion } from "@/lib/location/frentes";
import type { InstrumentoVigente } from "@/lib/location/instrumentos";
import type { FullLocationData } from "@/lib/location/models";

const T = new Date("2026-12-01T15:00:05.000Z");

function datos(parcial: Partial<FullLocationData> = {}): FullLocationData {
  return {
    location: "catalinas",
    timestamps: {
      co: null,
      nox: null,
      o3: null,
      so2: null,
      pm10: null,
      pm25: null,
      meteo: null,
    },
    latest_time: T,
    ...parcial,
  } as FullLocationData;
}

const i42: InstrumentoVigente = {
  measurement: "nox",
  marca: "THERMO",
  modelo: "42i",
  serie: "CM23067047",
};
const iT100: InstrumentoVigente = {
  measurement: "so2",
  marca: "TELEDYNE",
  modelo: "T100u",
  serie: "378",
};

describe("estadoDeStatus", () => {
  it.each([
    ["k", "ok", "SAMPLE"],
    ["v", "ok", "SAMPLE"],
    ["a", "alarma", "SAMPLE"],
    ["c", "alarma", "SAMPLE"],
    ["z", "calibracion", "ZERO"],
    ["s", "calibracion", "SPAN"],
    ["m", "calibracion", "MANT."],
    ["w", "calibracion", "WARM-UP"],
    [null, "sindatos", "SIN DATOS"],
  ])("status %s → %s", (status, estado, modo) => {
    expect(estadoDeStatus(status)).toEqual({ estado, modo });
  });

  it("un status desconocido no se presenta como medición normal", () => {
    expect(estadoDeStatus("x").estado).toBe("alarma");
  });
});

describe("tarjetasDeEstacion", () => {
  it("estadía con datos: el frente del modelo con sus valores y la hora", () => {
    const [t] = tarjetasDeEstacion(
      [i42],
      datos({
        no_mean: 20.4,
        no2_mean: 12.1,
        nox_mean: 32.5,
        nox_mean_status: "k",
        timestamps: { ...datos().timestamps, nox: T },
      }),
    );
    expect(t.clave).toBe("THERMO_42i");
    expect(t.estado).toBe("ok");
    expect(t.lecturas.map((l) => [l.parametro, l.valor])).toEqual([
      ["NO", 20.4],
      ["NO₂", 12.1],
      ["NOₓ", 32.5],
    ]);
    expect(t.hora).toEqual(T);
  });

  it("estadía sin datos: la tarjeta sigue, en sin datos y sin hora", () => {
    const [t] = tarjetasDeEstacion([iT100], datos());
    expect(t.measurement).toBe("so2");
    expect(t.estado).toBe("sindatos");
    expect(t.lecturas[0].valor).toBeNull();
    expect(t.hora).toBeNull();
  });

  it("datos sin estadía: no desaparecen, salen sin instrumento", () => {
    const [t] = tarjetasDeEstacion(
      [],
      datos({ o3_mean: 31.6, o3_mean_status: "k" }),
    );
    expect(t.measurement).toBe("o3");
    expect(t.clave).toBeNull();
    expect(t.instrumento).toBeNull();
    expect(t.lecturas[0].valor).toBe(31.6);
  });

  it("sin estadía ni datos no hay tarjeta; meteo nunca es una", () => {
    const meteo: InstrumentoVigente = {
      measurement: "meteo",
      marca: "DAVIS",
      modelo: "VANTAGEPRO2",
      serie: "DB151202013",
    };
    expect(tarjetasDeEstacion([meteo], datos())).toEqual([]);
  });

  it("respeta el orden de la página: co, nox, o3, so2, pm10, pm25", () => {
    const pm25: InstrumentoVigente = { ...i42, measurement: "pm25" };
    const co: InstrumentoVigente = { ...i42, measurement: "co" };
    const orden = tarjetasDeEstacion([pm25, iT100, co], datos()).map(
      (t) => t.measurement,
    );
    expect(orden).toEqual(["co", "so2", "pm25"]);
  });
});
