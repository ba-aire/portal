import { describe, expect, it } from "vitest";
import {
  completarMinutos,
  enColumnas,
  estadoDePrioridad,
  HORAS,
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
    expect(estadoDePrioridad(PRIORIDAD_STATUS.w)).toBe("calibracion");
  });

  it("usa la misma prioridad que el agregador del colector", () => {
    // core/status.py: {"c": 7, "m": 6, "w": 5, "a": 4, "s": 3, "z": 2, "v": 1, "k": 0}
    expect(PRIORIDAD_STATUS).toEqual({
      c: 7,
      m: 6,
      w: 5,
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

  it("los 7 días completos antes de la hora actual", () => {
    const r = rangoHoras(ahora);
    expect(r.desde.toISOString()).toBe("2026-11-25T22:00:00.000Z");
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

  it("las horas, en columnas: un lugar por hora y las que solo tienen alarmas", () => {
    const desde = new Date("2026-12-01T22:00:00Z");
    const fila = (t: string, valor: number | null, enAlarma = false) => ({
      t: new Date(t),
      parametro: "pm10",
      valor,
      enAlarma,
    });
    const r = enColumnas(
      [
        fila("2026-12-01T21:00:00Z", 1), // antes del rango: no entra
        fila("2026-12-01T23:00:00Z", 45),
        fila("2026-12-02T00:00:00Z", 900, true),
        fila("2026-12-02T01:00:00Z", null, true), // toda en calibración
      ],
      desde,
    );
    expect(r.desde).toBe("2026-12-01T22:00:00.000Z");
    expect(r.valores.pm10).toHaveLength(HORAS);
    expect(r.valores.pm10.slice(0, 4)).toEqual([null, 45, 900, null]);
    expect(r.enAlarma).toEqual({ pm10: [2] });
  });
});
