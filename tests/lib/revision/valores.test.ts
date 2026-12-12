import { describe, expect, it } from "vitest";
import {
  horaDentro,
  horasQueToca,
  minutoDentro,
  pivotarValores,
  resolucionDeValores,
} from "@/lib/revision/valores";

const t = (s: string) => new Date(`2026-11-10T${s}:00Z`);
const DIA = 24 * 60 * 60 * 1000;

describe("resolucionDeValores", () => {
  it("minuto a minuto hasta 3 horas", () => {
    expect(resolucionDeValores(t("10:00"), t("10:01"))).toBe("minuto");
    expect(resolucionDeValores(t("10:00"), t("13:00"))).toBe("minuto");
  });
  it("hora a hora pasadas las 3 horas y hasta 7 días", () => {
    expect(resolucionDeValores(t("10:00"), t("13:01"))).toBe("hora");
    const desde = t("10:00");
    expect(
      resolucionDeValores(desde, new Date(desde.getTime() + 7 * DIA)),
    ).toBe("hora");
  });
  it("sin valores pasada la semana", () => {
    const desde = t("10:00");
    expect(
      resolucionDeValores(desde, new Date(desde.getTime() + 7 * DIA + 60_000)),
    ).toBe("ninguna");
  });
});

describe("horasQueToca", () => {
  it("cuenta la hora parcial del principio y la del final", () => {
    expect(horasQueToca(t("10:30"), t("12:15"))).toBe(3);
    expect(horasQueToca(t("10:00"), t("12:00"))).toBe(2);
  });
});

describe("dentro del período", () => {
  it("un minuto, en [desde, hasta)", () => {
    const d = minutoDentro(t("10:00"), t("10:05"));
    expect(d(t("09:59"))).toBe(false);
    expect(d(t("10:00"))).toBe(true);
    expect(d(t("10:04"))).toBe(true);
    expect(d(t("10:05"))).toBe(false);
  });
  it("una hora, si se superpone con el período", () => {
    const d = horaDentro(t("10:30"), t("12:15"));
    expect(d(t("09:00"))).toBe(false);
    expect(d(t("10:00"))).toBe(true);
    expect(d(t("12:00"))).toBe(true);
    expect(d(t("13:00"))).toBe(false);
  });
});

describe("pivotarValores", () => {
  it("una fila por instante, ordenadas, con un valor por parámetro", () => {
    const filas = pivotarValores(
      [
        { instante: t("10:01"), parameter_code: "no", valor: 2 },
        { instante: t("10:00"), parameter_code: "no", valor: 1 },
        { instante: t("10:00"), parameter_code: "no2", valor: -3 },
      ],
      minutoDentro(t("10:01"), t("10:02")),
      (f) => ({ valor: f.valor }),
    );
    expect(filas).toEqual([
      {
        instante: t("10:00").toISOString(),
        dentro: false,
        valores: { no: { valor: 1 }, no2: { valor: -3 } },
      },
      {
        instante: t("10:01").toISOString(),
        dentro: true,
        valores: { no: { valor: 2 } },
      },
    ]);
  });
});
