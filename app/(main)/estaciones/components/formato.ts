/** @file Números, horas y textos de /estaciones, en hora argentina. */
import type { ZonaEstacion } from "@/lib/location/instrumentos";

const ZONA = "America/Argentina/Buenos_Aires";

/** Coma decimal, siempre los mismos decimales, nunca "-0"; "s/d" sin dato. */
export function formatoValor(
  valor: number | null | undefined,
  decimales: number,
): string {
  if (valor == null || !Number.isFinite(valor)) return "s/d";
  const r = Number(valor.toFixed(decimales));
  return (r === 0 ? 0 : r).toLocaleString("es-AR", {
    minimumFractionDigits: decimales,
    maximumFractionDigits: decimales,
    // Sin separador de miles: "1.013 hPa" se lee como un decimal.
    useGrouping: false,
  });
}

const hm = new Intl.DateTimeFormat("es-AR", {
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
  timeZone: ZONA,
});
const hms = new Intl.DateTimeFormat("es-AR", {
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hourCycle: "h23",
  timeZone: ZONA,
});
const dm = new Intl.DateTimeFormat("es-AR", {
  day: "2-digit",
  month: "2-digit",
  timeZone: ZONA,
});
const larga = new Intl.DateTimeFormat("es-AR", {
  weekday: "short",
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: ZONA,
});

type Instante = string | number | Date;
export const horaMinuto = (t: Instante) => hm.format(new Date(t));
export const horaSegundos = (t: Instante) => hms.format(new Date(t));
export const diaMes = (t: Instante) => dm.format(new Date(t));
export const fechaLarga = (t: Instante) => larga.format(new Date(t));

/**
 * La hora a la que corresponde el valor del BAM que está en pantalla: da uno por
 * hora, el promedio de la hora ANTERIOR (`publica_hora_anterior` en dim.models),
 * y se la nombra por su inicio, como en todo el portal.
 */
export const horaDelBam = (lectura: Date) =>
  horaMinuto(Math.floor(lectura.getTime() / 3_600_000) * 3_600_000 - 3_600_000);

const CARDINAL = ["N", "NE", "E", "SE", "S", "SO", "O", "NO"];

const CARDINAL_ENTERO: Record<string, string> = {
  N: "norte",
  NE: "noreste",
  E: "este",
  SE: "sudeste",
  S: "sur",
  SO: "sudoeste",
  O: "oeste",
  NO: "noroeste",
};

/** De dónde viene el viento, en punto cardinal (0° es el norte). */
export const cardinal = (grados: number) =>
  CARDINAL[Math.round((((grados % 360) + 360) % 360) / 45) % 8];

/** Lo mismo en palabras: «este». */
export const cardinalEntero = (grados: number) =>
  CARDINAL_ENTERO[cardinal(grados)];

/** «Zona mixta · tránsito medio-bajo · con incidencia de fuentes fijas». */
export function textoZona(z: ZonaEstacion | null): string {
  if (!z) return "";
  const bajo = (t: string) => t.charAt(0).toLowerCase() + t.slice(1);
  const fuentes = z.fuentes && bajo(z.fuentes);
  return [
    z.zona && `Zona ${bajo(z.zona)}`,
    z.transito && `tránsito ${bajo(z.transito)}`,
    fuentes &&
      (fuentes.includes("fuentes") ? fuentes : `${fuentes} de fuentes fijas`),
  ]
    .filter(Boolean)
    .join(" · ");
}
