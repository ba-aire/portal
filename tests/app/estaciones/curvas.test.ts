// Las cuentas de las curvas de /estaciones: qué serie sale de la historia, en
// qué tramos se corta y qué dicen los ejes.
import { describe, expect, it } from "vitest";
import {
  area,
  camino,
  ejeDeValores,
  esHoraria,
  marcasDeTiempo,
  periodosDe,
  serieDe,
  textoMarca,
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

  it("el relleno va de la curva al eje, y no hasta arriba", () => {
    const puntos: Array<[number, number]> = [
      [10, 40],
      [20, 30],
    ];
    expect(area(puntos, 100, [10, 20])).toBe(
      "M10.0 100.0L10.0 40.0L10.0 40.0L20.0 30.0L20.0 30.0L20.0 100.0Z",
    );
    // Un solo minuto en calibración: una columna de un minuto de ancho.
    expect(area([[10, 40]], 100, [5, 15])).toBe(
      "M5.0 100.0L5.0 40.0L10.0 40.0L15.0 40.0L15.0 100.0Z",
    );
  });
});

describe("periodosDe", () => {
  it("con lugar para tres, los 14 días tienen su gráfico", () => {
    expect(periodosDe(false, 3)).toEqual([["h1"], ["h24", "d7"], ["d14"]]);
    // El BAM da un valor por hora: no tiene última hora.
    expect(periodosDe(true, 3)).toEqual([["h24"], ["d7"], ["d14"]]);
  });

  it("con lugar para dos, van en el selector del de abajo", () => {
    expect(periodosDe(false, 2)).toEqual([["h1"], ["h24", "d7", "d14"]]);
    expect(periodosDe(true, 2)).toEqual([["h24"], ["d7", "d14"]]);
  });

  it("sin lugar, uno solo con todos los períodos", () => {
    expect(periodosDe(false, 1)).toEqual([["h1", "h24", "d7", "d14"]]);
  });
});

describe("ejes", () => {
  const marcas = (valores: number[], decimales = 1, alto = 160) =>
    ejeDeValores(valores, decimales, alto).marcas.map(textoMarca);

  it("el eje se ajusta a los datos, con marcas redondas y sin ceros de más", () => {
    expect(marcas([27, 27.6, 30.2])).toEqual(["27", "28", "29", "30", "31"]);
    expect(marcas([8.4, 26.3])).toEqual(["5", "10", "15", "20", "25", "30"]);
    expect(marcas([0.36, 0.44], 2)).toEqual([
      "0,36",
      "0,38",
      "0,4",
      "0,42",
      "0,44",
    ]);
  });

  it("en un gráfico más alto, el eje es más largo y lleva más marcas", () => {
    const m = marcas([8.4, 26.3], 1, 500);
    expect(m.slice(0, 2)).toEqual(["7,5", "10"]);
    expect(m).toHaveLength(9);
  });

  it("en un gráfico bajo lleva pocas marcas", () => {
    expect(marcas([8.4, 26.3], 1, 100)).toEqual(["0", "10", "20", "30"]);
  });

  it("un valor quieto no llena el gráfico con su ruido", () => {
    const { desde, hasta } = ejeDeValores([24, 24], 0, 380);
    expect(hasta - desde).toBeGreaterThanOrEqual(5);
    expect(marcas([0, 0])).toEqual(["0", "0,1", "0,2", "0,3", "0,4", "0,5"]);
  });

  it("un cero de calibración negativo entra en el eje", () => {
    const { desde, hasta } = ejeDeValores([-0.3, 12], 1, 380);
    expect(desde).toBeLessThanOrEqual(-0.3);
    expect(hasta).toBeGreaterThanOrEqual(12);
  });

  it.each([
    [[1003, 1004]],
    [[0.001, 0.0013]],
    [[-2, -1.5]],
    [[99.9, 100.1]],
    [[0, 480]],
  ])("los datos %j quedan dentro del eje, con cinco a diez marcas", (v) => {
    const e = ejeDeValores(v, 1, 380);
    expect(e.desde).toBeLessThanOrEqual(Math.min(...v));
    expect(e.hasta).toBeGreaterThanOrEqual(Math.max(...v));
    expect(e.marcas.length).toBeGreaterThanOrEqual(5);
    expect(e.marcas.length).toBeLessThanOrEqual(10);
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
