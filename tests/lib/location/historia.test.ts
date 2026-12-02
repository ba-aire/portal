import { describe, expect, it } from "vitest";
import {
  formatoValor,
  partir,
  puntoCardinal,
  trazo,
} from "@/app/(main)/estaciones/components/consola/graficos";
import {
  completarHoras,
  completarMinutos,
  estadoDePrioridad,
  PRIORIDAD_STATUS,
  rangoHoras,
  rangoMinutos,
} from "@/lib/location/historia";

describe("estadoDePrioridad", () => {
  it("traduce el peor status del minuto a la marca de la barra", () => {
    expect(estadoDePrioridad(null)).toBe("nada");
    expect(estadoDePrioridad(PRIORIDAD_STATUS.k)).toBe("ok");
    expect(estadoDePrioridad(PRIORIDAD_STATUS.v)).toBe("ok");
    expect(estadoDePrioridad(PRIORIDAD_STATUS.a)).toBe("alarma");
    expect(estadoDePrioridad(PRIORIDAD_STATUS.c)).toBe("alarma");
    expect(estadoDePrioridad(PRIORIDAD_STATUS.z)).toBe("calibracion");
    expect(estadoDePrioridad(PRIORIDAD_STATUS.s)).toBe("calibracion");
    expect(estadoDePrioridad(PRIORIDAD_STATUS.m)).toBe("calibracion");
  });

  it("usa la misma prioridad que el agregador del colector", () => {
    // core/status.py: {"c": 6, "m": 5, "a": 4, "s": 3, "z": 2, "v": 1, "k": 0}
    expect(PRIORIDAD_STATUS).toEqual({
      c: 6,
      m: 5,
      a: 4,
      s: 3,
      z: 2,
      v: 1,
      k: 0,
    });
  });
});

describe("rangos", () => {
  const ahora = new Date("2026-12-02T22:45:24Z");

  it("60 minutos que terminan en el minuto actual", () => {
    const r = rangoMinutos(ahora);
    expect(r.desde.toISOString()).toBe("2026-12-02T21:46:00.000Z");
    expect(r.hasta.toISOString()).toBe("2026-12-02T22:46:00.000Z");
  });

  it("24 horas completas antes de la actual", () => {
    const r = rangoHoras(ahora);
    expect(r.desde.toISOString()).toBe("2026-12-01T22:00:00.000Z");
    expect(r.hasta.toISOString()).toBe("2026-12-02T22:00:00.000Z");
  });
});

describe("completar", () => {
  it("un lugar por minuto; los que faltan quedan en 'nada'", () => {
    const desde = new Date("2026-12-02T21:46:00Z");
    const serie = completarMinutos(
      [{ t: "2026-12-02T21:47:00.000Z", valores: { co: 0.5 }, estado: "ok" }],
      desde,
    );
    expect(serie).toHaveLength(60);
    expect(serie[0]).toEqual({
      t: "2026-12-02T21:46:00.000Z",
      valores: {},
      estado: "nada",
    });
    expect(serie[1].valores.co).toBe(0.5);
    expect(serie[59].t).toBe("2026-12-02T22:45:00.000Z");
  });

  it("un lugar por hora", () => {
    const desde = new Date("2026-12-01T22:00:00Z");
    const serie = completarHoras(
      [{ t: "2026-12-02T21:00:00.000Z", valor: 45 }],
      desde,
    );
    expect(serie).toHaveLength(24);
    expect(serie[23]).toEqual({ t: "2026-12-02T21:00:00.000Z", valor: 45 });
    expect(serie[0].valor).toBeNull();
  });
});

describe("trazo", () => {
  it("sin valores no dibuja nada", () => {
    expect(trazo([null, null], 300, 40)).toEqual({
      linea: "",
      area: "",
      min: null,
      max: null,
    });
  });

  it("un null corta la línea en dos tramos", () => {
    const t = trazo([1, 2, null, 2, 1], 300, 40);
    expect(t.linea.match(/M/g)).toHaveLength(2);
    expect(t.area.match(/Z/g)).toHaveLength(2);
    expect(t.min).toBe(1);
    expect(t.max).toBe(2);
    // El máximo va arriba (y = 3) y el mínimo abajo (y = 37).
    expect(t.linea.startsWith("M0.0 37.0 L75.0 3.0")).toBe(true);
  });

  it("una serie constante no divide por cero", () => {
    expect(trazo([5, 5, 5], 300, 40).linea).toBe(
      "M0.0 37.0 L150.0 37.0 L300.0 37.0",
    );
  });
});

describe("formato y rótulos", () => {
  it("coma decimal, sin -0 y s/d", () => {
    expect(formatoValor(9.04, 1)).toBe("9,0");
    expect(formatoValor(-0.004, 2)).toBe("0,00");
    expect(formatoValor(null, 1)).toBe("s/d");
  });

  it("separa el subíndice", () => {
    expect(partir("PM₂.₅")).toEqual({ base: "PM", sub: "2.5" });
    expect(partir("NOₓ")).toEqual({ base: "NO", sub: "x" });
    expect(partir("O₃")).toEqual({ base: "O", sub: "3" });
    expect(partir("CO")).toEqual({ base: "CO", sub: "" });
  });

  it("punto cardinal", () => {
    expect(puntoCardinal(0)).toBe("N");
    expect(puntoCardinal(77)).toBe("ENE");
    expect(puntoCardinal(359)).toBe("N");
    expect(puntoCardinal(225)).toBe("SO");
  });
});
