/**
 * @file El estado de un equipo en /estaciones: sus colores y cómo se dice. El
 * color es siempre del estado, nunca del contaminante, y lo repite un texto.
 */
import type { EstadoFrente } from "@/lib/location/frentes";
import type { EstadoMinuto } from "@/lib/location/historia";

/**
 * Texto en el gráfico, línea de la curva, fondo del tramo, pastilla del estado,
 * borde de la tarjeta elegida y sombra de la tarjeta (RGB), en ese estado.
 */
export const TONO: Record<
  EstadoFrente,
  {
    texto: string;
    linea: string;
    fondo: string;
    pastilla: string;
    elegida: string;
    sombra: string;
  }
> = {
  ok: {
    texto: "#08765a",
    linea: "#0a8f6c",
    fondo: "transparent",
    pastilla: "rounded-[5px] bg-[#d5f0e4] px-1.5 py-0.5 text-[#075a44]",
    elegida: "border-[#08765a] ring-[#08765a]",
    sombra: "[--sombra:8_118_90]",
  },
  calibracion: {
    texto: "#8a5a00",
    linea: "#a86c00",
    fondo: "#fff1cc",
    pastilla: "rounded-[5px] bg-[#ffe6ad] px-1.5 py-0.5 text-[#734a00]",
    elegida: "border-[#8a5a00] ring-[#8a5a00]",
    sombra: "[--sombra:201_133_0]",
  },
  alarma: {
    texto: "#c2214a",
    linea: "#c2214a",
    fondo: "#fde8ed",
    pastilla: "rounded-[5px] bg-[#fbd5de] px-1.5 py-0.5 text-[#a01439]",
    elegida: "border-[#c2214a] ring-[#c2214a]",
    sombra: "[--sombra:194_33_74]",
  },
  sindatos: {
    texto: "#546a78",
    linea: "#546a78",
    fondo: "transparent",
    pastilla: "text-[#546a78]",
    elegida: "border-[#546a78] ring-[#546a78]",
    sombra: "[--sombra:84_106_120]",
  },
};

/** El estado en palabras, desde el status crudo de bronze. */
export function textoEstado(status: string | null | undefined): string {
  switch (status) {
    case "k":
    case "v":
      return "OK";
    case "a":
      return "Alarma equipo";
    case "c":
      return "Error de conexión";
    case "z":
      return "Zero cal";
    case "s":
      return "Span cal";
    case "m":
      return "Mantenimiento";
    default:
      return status ? `Status ${status.toUpperCase()}` : "Sin lectura";
  }
}

const CORTO: Record<string, string> = {
  "Alarma equipo": "Alarma",
  "Error de conexión": "Conexión",
  Mantenimiento: "Mant.",
};

/** Lo mismo donde no hay lugar: «Alarma», «Mant.». */
export const textoCorto = (status: string | null | undefined) => {
  const t = textoEstado(status);
  return CORTO[t] ?? t;
};

/** «Sin lectura hace 12 min»; el repositorio no mira más atrás de 15 minutos. */
export function sinLectura(
  ts: string | Date | null | undefined,
  ahora: number,
): string {
  if (!ts) return "Sin lectura en los últimos 15 min";
  const min = Math.max(
    1,
    Math.floor((ahora - new Date(ts).getTime()) / 60_000),
  );
  return `Sin lectura hace ${min} min`;
}

/**
 * Desde cuándo está en su estado de ahora: el primer minuto del tramo anormal
 * con que termina la última hora. Null si termina bien o si no hay historia;
 * `antes` si el tramo ya venía de antes de esa hora.
 */
export function desdeCuando(
  minutos: Array<{ t: string; estado: EstadoMinuto }> | undefined,
  estado: EstadoFrente,
): { t: string; antes: boolean } | null {
  if (!minutos?.length || (estado !== "alarma" && estado !== "calibracion"))
    return null;
  let i = minutos.length;
  // Un minuto sin lecturas en el medio no corta el tramo; al final, sí espera.
  while (
    i > 0 &&
    (minutos[i - 1].estado === estado || minutos[i - 1].estado === "nada")
  )
    i--;
  const primero = minutos.findIndex((m, j) => j >= i && m.estado === estado);
  if (primero === -1) return null;
  return { t: minutos[primero].t, antes: i === 0 };
}
