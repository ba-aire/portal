import { describe, expect, it } from "vitest";
import {
  desdeCuando,
  sinLectura,
  textoCorto,
  textoEstado,
} from "@/app/(main)/estaciones/components/estado";
import {
  cardinal,
  cardinalEntero,
  formatoValor,
  horaDelBam,
  textoZona,
} from "@/app/(main)/estaciones/components/formato";
import type { EstadoMinuto } from "@/lib/location/historia";

describe("estado", () => {
  it("dice el status en palabras; uno desconocido no pasa por OK", () => {
    expect(["k", "v", "a", "z", "m", "w", null].map(textoEstado)).toEqual([
      "OK",
      "OK",
      "Alarma equipo",
      "Zero cal",
      "Mantenimiento",
      "Calentamiento",
      "Sin lectura",
    ]);
    expect(textoEstado("x")).toBe("Status X");
    expect(["a", "m", "w", "z"].map(textoCorto)).toEqual([
      "Alarma",
      "Mant.",
      "Calent.",
      "Zero cal",
    ]);
  });

  it("hace cuánto no llega una lectura", () => {
    const ahora = new Date("2026-12-22T14:00:00Z").getTime();
    expect(sinLectura("2026-12-22T13:52:00Z", ahora)).toBe(
      "Sin lectura hace 8 min",
    );
    expect(sinLectura(null, ahora)).toBe("Sin lectura en los últimos 15 min");
  });
});

describe("desdeCuando", () => {
  const min = (...estados: EstadoMinuto[]) =>
    estados.map((estado, i) => ({ t: `t${i}`, estado }));

  it("el primer minuto del tramo con que termina la hora", () => {
    expect(
      desdeCuando(min("alarma", "ok", "alarma", "alarma"), "alarma"),
    ).toEqual({ t: "t2", antes: false });
  });

  it("un minuto sin lecturas en el medio no lo corta", () => {
    expect(
      desdeCuando(min("ok", "alarma", "nada", "alarma"), "alarma")?.t,
    ).toBe("t1");
  });

  it("avisa si ya venía de antes de la hora", () => {
    expect(desdeCuando(min("alarma", "alarma"), "alarma")?.antes).toBe(true);
  });

  it("en OK, sin historia o con la historia atrasada no dice nada", () => {
    expect(desdeCuando(min("ok"), "ok")).toBeNull();
    expect(desdeCuando(undefined, "alarma")).toBeNull();
    expect(desdeCuando(min("ok", "ok"), "alarma")).toBeNull();
  });
});

describe("formato", () => {
  it("coma decimal, sin -0 y s/d", () => {
    expect(formatoValor(9.04, 1)).toBe("9,0");
    expect(formatoValor(-0.004, 2)).toBe("0,00");
    expect(formatoValor(1013, 0)).toBe("1013");
    expect(formatoValor(null, 1)).toBe("s/d");
  });

  it("el BAM muestra la hora anterior, por su inicio y en hora argentina", () => {
    expect(horaDelBam(new Date("2026-12-22T14:20:00Z"))).toBe("10:00");
  });

  it.each([
    [0, "N", "norte"],
    [80, "E", "este"],
    [135, "SE", "sudeste"],
    [350, "N", "norte"],
    [-10, "N", "norte"],
  ])("%s° es %s, «%s»", (grados, punto, entero) => {
    expect(cardinal(grados)).toBe(punto);
    expect(cardinalEntero(grados)).toBe(entero);
  });

  it("la zona, con lo que haya", () => {
    expect(
      textoZona({
        zona: "Mixta",
        transito: "Medio-bajo",
        fuentes: "Con incidencia de fuentes fijas",
      }),
    ).toBe(
      "Zona mixta · tránsito medio-bajo · con incidencia de fuentes fijas",
    );
    expect(
      textoZona({ zona: "Residencial", transito: null, fuentes: null }),
    ).toBe("Zona residencial");
    expect(textoZona(null)).toBe("");
  });
});
