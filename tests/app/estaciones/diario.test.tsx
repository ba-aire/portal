// El gráfico de los últimos 14 días y sus límites (BAIRE-164).
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/hooks/useTamano", () => ({
  default: () => [() => {}, { ancho: 700, alto: 260 }],
}));

import {
  limiteElegido,
  limitesDelParametro,
  resumenDe,
  SIN_LIMITE,
  textoPorEncima,
} from "@/app/(main)/estaciones/components/diario";
import { Diario } from "@/app/(main)/estaciones/components/grafico-diario";
import { type Dias, fechasDesde, type Limite } from "@/lib/location/dias";
import type { Lectura } from "@/lib/location/frentes";

const lim = (
  parametro: string,
  norma: string,
  ventana: Limite["ventana"],
  valor: number,
): Limite => ({ id: `${norma}|${ventana}`, parametro, norma, ventana, valor });

const res68 = lim("pm10", "Res. 68/APRA/21, etapa 3", "24h", 100);
const oms = lim("pm10", "OMS 2021", "24h", 45);
const co = lim("co", "Res. 68/APRA/21, etapa 3", "8h", 9);
const pm10 = [25, 19, 45, 50, null, ...new Array(9).fill(30)];
const dias: Dias = {
  fechas: fechasDesde(new Date("2026-12-11T03:00:00Z")),
  valores: { "24h": { pm10 }, "8h": {}, "1h": {} },
  limites: [res68, oms, co],
};
const l = {
  codigo: "pm10",
  parametro: "PM₁₀",
  unidad: "µg/m³",
  decimales: 0,
} as Lectura;
const texto = (limite: Limite | null, d: Dias | null = dias) =>
  renderToStaticMarkup(<Diario l={l} dias={d} limite={limite} />);

describe("límites de un contaminante", () => {
  const propios = limitesDelParametro(dias, "pm10");

  it("solo los suyos, y arranca en el primero", () => {
    expect(propios).toEqual([res68, oms]);
    expect(limiteElegido(propios, null)).toBe(res68);
    expect(limiteElegido(propios, oms.id)).toBe(oms);
  });

  it("si no tiene el que se había pedido vuelve al primero", () => {
    expect(limiteElegido(propios, "Ley 20284|1h")).toBe(res68);
    expect(limiteElegido([], oms.id)).toBeNull();
    expect(limitesDelParametro(null, "pm10")).toEqual([]);
  });

  it("se puede elegir ninguno", () => {
    expect(limiteElegido(propios, SIN_LIMITE)).toBeNull();
  });
});

describe("resumenDe", () => {
  it("igualar el límite no es estar por encima", () => {
    const r = resumenDe(pm10, 45);
    expect(r).toEqual({ conDato: 13, porEncima: 1 });
    expect(textoPorEncima(r)).toBe("1 de 13 días por encima del límite");
    expect(textoPorEncima(resumenDe(pm10, 100))).toBe(
      "ningún día por encima del límite",
    );
  });
});

describe("Diario", () => {
  it("dibuja el límite con su norma y resalta el día que lo pasa", () => {
    const html = texto(oms);
    expect(html).toContain("OMS 2021: 45 µg/m³");
    // El máximo no se repite en el texto: está escrito en su barra.
    expect(html).not.toContain("· máximo");
    expect(html).toContain("1 de 13 días por encima del límite");
    expect(html.match(/<rect[^>]*class="fill-primary"/g)).toHaveLength(1);
    // El día sin datos suficientes se dice, y no tiene barra.
    expect(html).toContain("15/12, sin datos suficientes");
    expect(html.match(/<rect/g)).toHaveLength(13);
  });

  it("sin límite es el promedio diario, sin línea ni cuenta", () => {
    const html = texto(null);
    expect(html).toContain("Promedio diario, últimos 14 días");
    expect(html).not.toContain("límite");
    expect(html).not.toContain("stroke-dasharray");
  });

  it("dice cuando no hay datos y cuando todavía no llegaron", () => {
    expect(texto(co)).toContain("Ningún día con datos validados suficientes.");
    expect(texto(null, null)).toContain("Cargando los días…");
  });
});
