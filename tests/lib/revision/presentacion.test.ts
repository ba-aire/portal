import { describe, expect, it } from "vitest";
import {
  avisoSinEfecto,
  etiquetaSerie,
  formatearInstante,
  localAIso,
  minutosQueCambia,
  nombreEquipo,
  opcionesDeSerie,
  serieDeOpcion,
} from "@/lib/revision/presentacion";

const PARAMETROS = [
  { parameter_code: "co", display_name: "CO", measurement: "co" },
  { parameter_code: "no", display_name: "NO", measurement: "nox" },
  { parameter_code: "no2", display_name: "NO₂", measurement: "nox" },
  { parameter_code: "nox", display_name: "NOx", measurement: "nox" },
];

describe("opcionesDeSerie", () => {
  it("ofrece como equipo solo los que miden más de un parámetro", () => {
    const o = opcionesDeSerie(PARAMETROS);
    expect(o.equipos).toEqual([
      { value: "m:nox", label: "Equipo NOx (no, no2, nox)" },
    ]);
    expect(o.parametros.map((p) => p.value)).toEqual([
      "p:co",
      "p:no",
      "p:no2",
      "p:nox",
    ]);
  });
});

describe("serieDeOpcion", () => {
  it.each([
    ["m:nox", { parameter_code: null, measurement: "nox" }],
    ["p:no2", { parameter_code: "no2", measurement: null }],
    ["", { parameter_code: null, measurement: null }],
  ])("%j", (valor, esperado) => {
    expect(serieDeOpcion(valor)).toEqual(esperado);
  });
});

describe("etiquetaSerie", () => {
  it("un equipo, por su nombre", () => {
    expect(
      etiquetaSerie({ parameter_code: null, measurement: "nox" }, PARAMETROS),
    ).toBe("Equipo NOx");
  });
  it("un parámetro, por su display_name", () => {
    expect(
      etiquetaSerie({ parameter_code: "no2", measurement: null }, PARAMETROS),
    ).toBe("NO₂");
  });
  it("un parámetro fuera del catálogo, por su código", () => {
    expect(etiquetaSerie({ parameter_code: "zz", measurement: null }, [])).toBe(
      "zz",
    );
    expect(etiquetaSerie({ parameter_code: null, measurement: null }, [])).toBe(
      "",
    );
  });
});

describe("nombreEquipo", () => {
  it("usa el nombre conocido o el código", () => {
    expect(nombreEquipo("pm25")).toBe("PM2.5");
    expect(nombreEquipo("nuevo")).toBe("nuevo");
  });
});

describe("localAIso y formatearInstante", () => {
  it("convierte la hora local del input a ISO y vuelve", () => {
    const iso = localAIso("2026-11-10T14:30");
    expect(iso).toBe(new Date(2026, 10, 10, 14, 30).toISOString());
    expect(formatearInstante(iso as string)).toContain("14:30");
    expect(formatearInstante(iso as string)).toContain("10/11/2026");
  });
  it.each(["", "no-es-fecha"])("%j es null", (v) => {
    expect(localAIso(v)).toBeNull();
  });
});

describe("minutosQueCambia y avisoSinEfecto (BAIRE-121)", () => {
  type Minutos = { minutos: Record<string, number> }[];

  // El caso que lo motivó: el equipo quedó en mantenimiento de más, midiendo bien.
  const soloMantenimiento: Minutos = [{ minutos: { service: 12, ok: 0 } }];

  it("reincorporar no toca el mantenimiento", () => {
    expect(minutosQueCambia("reincorporar", soloMantenimiento)).toBe(0);
    expect(avisoSinEfecto("reincorporar", soloMantenimiento)).toBe(
      "«Reincorporar alarmas» no cambiaría ningún minuto de este período: solo cambia minutos con estado Alarma, y no hay ninguno.",
    );
  });

  it("invalidar no toca el mantenimiento ni lo ya invalidado", () => {
    const p: Minutos = [{ minutos: { service: 5, invalidado: 30, zero: 10 } }];
    expect(minutosQueCambia("invalidar", p)).toBe(0);
    expect(avisoSinEfecto("invalidar", p)).toBe(
      "«Invalidar» no cambiaría ningún minuto de este período: solo cambia minutos con estado OK, Alarma o Ya reincorporado, y no hay ninguno.",
    );
  });

  it("suma todos los parámetros de un equipo", () => {
    const nox: Minutos = [
      { minutos: { alarm: 2, ok: 10 } },
      { minutos: { service: 4 } },
      { minutos: { alarm: 1 } },
    ];
    expect(minutosQueCambia("reincorporar", nox)).toBe(3);
    expect(minutosQueCambia("invalidar", nox)).toBe(13);
    expect(avisoSinEfecto("reincorporar", nox)).toBeNull();
  });

  it("basta un minuto de un parámetro para no avisar", () => {
    expect(
      avisoSinEfecto("reincorporar", [
        { minutos: { service: 59 } },
        { minutos: { alarm: 1 } },
      ]),
    ).toBeNull();
  });

  it("sin minutos en la serie, otro aviso", () => {
    const vacio: Minutos = [{ minutos: {} }, { minutos: {} }];
    expect(avisoSinEfecto("invalidar", vacio)).toBe(
      "No hay minutos de esta serie en el período: la revisión no cambiaría nada.",
    );
    expect(avisoSinEfecto("reincorporar", [])).toBe(
      "No hay minutos de esta serie en el período: la revisión no cambiaría nada.",
    );
  });
});

describe("reincorporar mantenimiento (BAIRE-120)", () => {
  type Minutos = { minutos: Record<string, number> }[];

  it("cambia los minutos en mantenimiento, el caso del issue", () => {
    const p: Minutos = [{ minutos: { service: 12, ok: 40 } }];
    expect(minutosQueCambia("reincorporar_mantenimiento", p)).toBe(12);
    expect(avisoSinEfecto("reincorporar_mantenimiento", p)).toBeNull();
  });

  it("no toca alarmas ni calibraciones", () => {
    const p: Minutos = [{ minutos: { alarm: 5, zero: 10, span: 3 } }];
    expect(avisoSinEfecto("reincorporar_mantenimiento", p)).toBe(
      "«Reincorporar mantenimiento» no cambiaría ningún minuto de este período: solo cambia minutos con estado Mantenimiento, y no hay ninguno.",
    );
  });

  it("lo ya reincorporado no cuenta para reincorporar, sí para invalidar", () => {
    const p: Minutos = [{ minutos: { reincorporado: 12 } }];
    expect(minutosQueCambia("reincorporar_mantenimiento", p)).toBe(0);
    expect(minutosQueCambia("reincorporar", p)).toBe(0);
    expect(minutosQueCambia("invalidar", p)).toBe(12);
  });
});
