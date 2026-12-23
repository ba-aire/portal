/**
 * @file El estado de un equipo en /estaciones: sus colores y cómo se dice. El
 * color es siempre del estado, nunca del contaminante, y lo repite un texto.
 */
import type { EstadoFrente } from "@/lib/location/frentes";
import type { EstadoMinuto } from "@/lib/location/historia";

/**
 * Texto en el gráfico, línea de la curva, relleno bajo ella, pastilla del estado,
 * su texto en una tarjeta de lectura, y el color de la línea de arriba (`--linea`,
 * `SUPERFICIE`), en ese estado.
 */
export const TONO: Record<
  EstadoFrente,
  {
    texto: string;
    linea: string;
    fondo: string;
    pastilla: string;
    letra: string;
    borde: string;
  }
> = {
  ok: {
    texto: "#08765a",
    linea: "#0a8f6c",
    fondo: "#ebf6f3",
    pastilla:
      "rounded-md border border-[#075a44]/30 bg-[#cdf2e0] px-1.5 py-px text-[#075a44]",
    letra: "text-[#075a44]",
    borde: "[--linea:#0a8f6c]",
  },
  calibracion: {
    texto: "#8a5a00",
    linea: "#a86c00",
    fondo: "#fdf1d0",
    pastilla:
      "rounded-md border border-[#734a00]/30 bg-[#fbe8bb] px-1.5 py-px text-[#734a00]",
    letra: "text-[#734a00]",
    borde: "[--linea:#e6a000]",
  },
  alarma: {
    texto: "#c2214a",
    linea: "#c2214a",
    fondo: "#fedee4",
    pastilla:
      "rounded-md border border-[#96103a]/30 bg-[#fec2cb] px-1.5 py-px text-[#96103a]",
    letra: "text-[#a3143a]",
    borde: "[--linea:#c2214a]",
  },
  sindatos: {
    texto: "#546a78",
    linea: "#546a78",
    fondo: "transparent",
    pastilla: "text-[#546a78]",
    letra: "text-[#546a78]",
    borde: "[--linea:#8fa5b1]",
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
