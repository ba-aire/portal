import { describe, expect, it } from "vitest";
import { avisosDe, textoAvisos } from "@/lib/location/avisos";
import type { InstrumentoVigente } from "@/lib/location/instrumentos";
import type { FullLocationData } from "@/lib/location/models";

const T = new Date("2026-12-22T14:20:05.000Z");
const equipo = (measurement: string): InstrumentoVigente => ({
  measurement,
  marca: "THERMO",
  modelo: "42i",
  serie: "1",
});

describe("avisosDe", () => {
  it("cuenta equipos, no lecturas: el de NOₓ en alarma es uno", () => {
    const data = {
      timestamps: { nox: T },
      freshness: { nox: "fresh", meteo: "stale" },
      no_mean: 1,
      no2_mean: 2,
      nox_mean: 3,
      nox_mean_status: "a",
    } as unknown as FullLocationData;
    expect(avisosDe([equipo("nox"), equipo("o3")], data)).toEqual({
      alarma: 1,
      sinLectura: 1,
    });
  });

  it("la meteorológica cuenta solo si está instalada y no transmite", () => {
    const con = (meteo: string) =>
      ({ timestamps: {}, freshness: { meteo } }) as unknown as FullLocationData;
    expect(avisosDe([], con("stale")).sinLectura).toBe(0);
    expect(avisosDe([equipo("meteo")], con("stale")).sinLectura).toBe(1);
    expect(avisosDe([equipo("meteo")], con("fresh")).sinLectura).toBe(0);
  });
});

describe("textoAvisos", () => {
  it.each([
    [undefined, ""],
    [{ alarma: 0, sinLectura: 0 }, ""],
    [{ alarma: 1, sinLectura: 0 }, "1 equipo en alarma"],
    [{ alarma: 0, sinLectura: 2 }, "2 equipos sin lectura"],
    [{ alarma: 1, sinLectura: 2 }, "1 equipo en alarma, 2 sin lectura"],
  ])("%o → «%s»", (a, texto) => {
    expect(textoAvisos(a)).toBe(texto);
  });
});
