/** @file Las cuentas del gráfico de los últimos 14 días. Sin React. */
import type { Dias, Limite, Ventana } from "@/lib/location/dias";

/** La opción del select que no dibuja ningún límite. */
export const SIN_LIMITE = "promedio";

/** Qué es el valor de cada día, según la ventana del límite. */
export const VALOR_DEL_DIA: Record<Ventana, string> = {
  "24h": "Promedio diario",
  "8h": "Máxima media móvil de 8 h de cada día",
  "1h": "Máximo horario de cada día",
};

/** «24h» → «24 h». */
export const textoVentana = (v: Ventana) => v.replace("h", " h");

export const limitesDelParametro = (dias: Dias | null, codigo: string) =>
  dias?.limites.filter((l) => l.parametro === codigo) ?? [];

/**
 * El límite que se dibuja: el pedido o, si este contaminante no lo tiene (o no se
 * pidió ninguno), el primero, que es el de la Res. 68 cuando hay.
 */
export const limiteElegido = (
  limites: Limite[],
  pedido: string | null,
): Limite | null =>
  pedido === SIN_LIMITE
    ? null
    : (limites.find((l) => l.id === pedido) ?? limites[0] ?? null);

export interface Resumen {
  /** Días con datos suficientes. */
  conDato: number;
  /** El día más alto. */
  maximo: { i: number; valor: number } | null;
  /** Días estrictamente por encima del límite, como los cuenta data. */
  porEncima: number;
}

export function resumenDe(
  valores: Array<number | null>,
  limite: number | null,
): Resumen {
  const r: Resumen = { conDato: 0, maximo: null, porEncima: 0 };
  valores.forEach((valor, i) => {
    if (valor == null) return;
    r.conDato++;
    if (!r.maximo || valor > r.maximo.valor) r.maximo = { i, valor };
    if (limite != null && valor > limite) r.porEncima++;
  });
  return r;
}

/** «2026-12-24» → «24/12». */
export const diaDeFecha = (f: string) => `${f.slice(8, 10)}/${f.slice(5, 7)}`;

/** «Ningún día por encima», «2 de 13 días por encima». */
export const textoPorEncima = ({ porEncima, conDato }: Resumen) =>
  porEncima === 0
    ? "ningún día por encima del límite"
    : `${porEncima} de ${conDato} días por encima del límite`;
