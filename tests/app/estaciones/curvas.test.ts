// Las cuentas de las curvas de /estaciones: qué serie sale de la historia, en
// qué tramos se corta y qué dicen los ejes.
import { describe, expect, it } from "vitest";
import {
  camino,
  esHoraria,
  marcasDeTiempo,
  marcasDeValor,
  rachas,
  resumen,
  serieDe,
  textoMarca,
  topeRedondo,
  tramos,
} from "@/app/(main)/estaciones/components/curvas";
import { tarjetasDeEstacion } from "@/lib/location/frentes";
import { type Historia, HORA_MS, HORAS } from "@/lib/location/historia";
import type { FullLocationData } from "@/lib/location/models";

const data = { location: "x", timestamps: {} } as unknown as FullLocationData;
const [nox, bam] = tarjetasDeEstacion(
  [
    { measurement: "nox", marca: "THERMO", modelo: "42i", serie: "1" },
    { measurement: "pm10", marca: "ECOTECH", modelo: "BAM1020", serie: "2" },
  ],
  data,
);

const DESDE = "2026-12-15T12:00:00.000Z";
const horas = (f: (i: number) => number | null) =>
  Array.from({ length: HORAS }, (_, i) => f(i));
const historia: Historia = {
  minutos: {
    nox: [
      {
        t: "2026-12-22T14:00:00.000Z",
        valores: { no: 8, no2: 18, nox: 26 },
        estado: "ok",
      },
      { t: "2026-12-22T14:01:00.000Z", valores: {}, estado: "nada" },
    ],
  },
  horas: {
    desde: DESDE,
    valores: {
      no: horas((i) => i),
      pm10: horas((i) => (i === 167 ? null : 20)),
    },
    enAlarma: { no: [166] },
  },
};

describe("serieDe", () => {
  it("la última hora sale de los minutos, con las lecturas del equipo", () => {
    const s = serieDe(nox, historia, "h1");
    expect(s.valores).toEqual({
      no: [8, null],
      no2: [18, null],
      nox: [26, null],
    });
    expect(s.estados).toEqual(["ok", "nada"]);
  });

  it("24 h son las últimas 24 de las 168, con su hora y su alarma", () => {
    const s = serieDe(nox, historia, "h24");
    expect(s.tiempos).toHaveLength(24);
    expect(s.tiempos[0]).toBe(new Date(DESDE).getTime() + 144 * HORA_MS);
    expect(s.valores.no[0]).toBe(144);
    expect(s.estados[22]).toBe("alarma");
    expect(s.estados[23]).toBe("ok");
    // Sin horas de un parámetro, la columna está entera y vacía.
    expect(s.valores.no2).toEqual(new Array(24).fill(null));
  });

  it("7 días son todas, y una hora sin dato es un hueco", () => {
    const s = serieDe(bam, historia, "d7");
    expect(s.tiempos).toHaveLength(HORAS);
    expect(s.estados[167]).toBe("nada");
  });

  it("sin historia, vacía", () => {
    expect(serieDe(nox, null, "h24").tiempos).toEqual([]);
  });

  it("solo el BAM va por hora", () => {
    expect([esHoraria(nox), esHoraria(bam)]).toEqual([false, true]);
  });
});

describe("tramos", () => {
  it("un minuto sin lecturas corta la curva", () => {
    expect(tramos([1, 2, null, 3], ["ok", "ok", "nada", "ok"])).toEqual([
      { estado: "ok", desde: 0, hasta: 1 },
      { estado: "ok", desde: 3, hasta: 3 },
    ]);
  });

  it("la alarma se une a lo que la rodea, en rojo", () => {
    expect(
      tramos([1, 2, 3, 4, 5], ["ok", "ok", "alarma", "alarma", "ok"]),
    ).toEqual([
      { estado: "ok", desde: 0, hasta: 1 },
      { estado: "alarma", desde: 1, hasta: 4 },
      { estado: "ok", desde: 4, hasta: 4 },
    ]);
  });

  it("la calibración no se une: no mide el mismo aire", () => {
    expect(
      tramos([20, 0, 0, 21], ["ok", "calibracion", "calibracion", "ok"]),
    ).toEqual([
      { estado: "ok", desde: 0, hasta: 0 },
      { estado: "calibracion", desde: 1, hasta: 2 },
      { estado: "ok", desde: 3, hasta: 3 },
    ]);
  });

  it("rachas: los períodos que se sombrean", () => {
    expect(rachas(["ok", "alarma", "alarma", "ok", "calibracion"])).toEqual([
      { estado: "alarma", desde: 1, hasta: 2 },
      { estado: "calibracion", desde: 4, hasta: 4 },
    ]);
  });
});

describe("resumen", () => {
  it("cuenta solo los puntos en OK y dice si dejó alguno afuera", () => {
    expect(resumen([10, 20, 400], ["ok", "ok", "calibracion"])).toEqual({
      min: 10,
      prom: 15,
      max: 20,
      parcial: true,
    });
    expect(resumen([10, null], ["ok", "nada"])?.parcial).toBe(false);
    expect(resumen([5], ["alarma"])).toBeNull();
  });
});

describe("ejes", () => {
  it.each([
    [0, 1],
    [0.42, 0.5],
    [2.1, 2.5],
    [26, 50],
    [20, 20],
    [101, 200],
  ])("tope redondo de %s: %s", (max, tope) => {
    expect(topeRedondo(max)).toBeCloseTo(tope);
  });

  it("las marcas son redondas, con coma y sin ceros de más", () => {
    expect(marcasDeValor(50, 200).map(textoMarca)).toEqual([
      "0",
      "10",
      "20",
      "30",
      "40",
      "50",
    ]);
    expect(marcasDeValor(2, 200).map(textoMarca)).toEqual([
      "0",
      "0,5",
      "1",
      "1,5",
      "2",
    ]);
    expect(marcasDeValor(2.5, 80).map(textoMarca)).toEqual(["0", "2,5"]);
  });

  it("las horas caen en punto de Argentina; los días, a medianoche", () => {
    const h = Array.from(
      { length: 48 },
      (_, i) => new Date("2026-12-20T10:00:00Z").getTime() + i * HORA_MS,
    );
    // 00:00 de Argentina son las 03:00 UTC.
    expect(marcasDeTiempo(h, "d7", false)).toEqual([17, 41]);
    expect(marcasDeTiempo(h.slice(0, 24), "h24", true)).toEqual([
      5, 11, 17, 23,
    ]);
  });

  it("un punto solo es un segmento de largo cero", () => {
    expect(camino([[1, 2]])).toBe("M1.0 2.0L1.0 2.0");
  });
});
