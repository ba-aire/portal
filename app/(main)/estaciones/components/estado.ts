/**
 * @file El estado de un equipo en /estaciones: sus colores y cómo se dice. El
 * color es siempre del estado, nunca del contaminante, y lo repite un texto. Lo
 * normal, OK, va en el celeste de la marca; solo resalta lo que no lo está. La
 * calibración va en naranja, porque el amarillo del portal quiere decir «acción», y la
 * alarma en un rojo coral, el complementario del celeste; los tres tienen la misma
 * luminosidad (OKLCH, 0,58 a 0,60). El naranja y el rojo se parecen, sobre todo para
 * una persona daltónica: el texto del estado no se puede sacar.
 */
import type { EstadoFrente } from "@/lib/location/frentes";
import type { EstadoMinuto } from "@/lib/location/historia";

/**
 * El celeste de la marca (`--secondary`), oscurecido para que una línea fina se vea
 * sobre blanco: el original tiene un contraste de 1,5 y este de 4,1. Los valores van
 * más oscuros.
 */
const CELESTE = "#1f8a8e";

/**
 * El mismo tono, más oscuro (5,5 sobre blanco): los íconos de Meteorológica y Cabina y
 * la flecha del viento, que son trazos finos de 15 px y con el celeste de las curvas se
 * veían lavados, y el valor de una tarjeta de lectura.
 */
export const CELESTE_OSCURO = "#187478";

/**
 * Texto en el gráfico, línea de la curva, relleno bajo ella, valor de una tarjeta de
 * lectura, pastilla del estado y borde de la tarjeta elegida, en ese estado. El valor es
 * más oscuro que la línea (5,5 a 6,1 sobre blanco): es lo que más se lee. El de la
 * elegida se aclara apenas (`valorElegida`, 4,75) y su borde va del mismo color.
 */
export const TONO: Record<
  EstadoFrente,
  {
    texto: string;
    linea: string;
    fondo: string;
    valor: string;
    valorElegida: string;
    pastilla: string;
    borde: string;
  }
> = {
  ok: {
    texto: "#143043",
    linea: CELESTE,
    fondo: "#e6f7f5",
    valor: CELESTE_OSCURO,
    valorElegida: "#1e7f83",
    pastilla:
      "rounded-md border border-ok-borde bg-ok-suave px-1.5 py-px text-ok-fuerte",
    borde: "border-[#1e7f83] ring-1 ring-[#1e7f83]",
  },
  calibracion: {
    texto: "#a14f09",
    linea: "#c3610d",
    fondo: "#ffeee2",
    valor: "#a14f09",
    valorElegida: "#b45a0c",
    pastilla:
      "rounded-md border border-aviso-borde bg-aviso-suave px-1.5 py-px text-aviso-fuerte",
    borde: "border-[#b45a0c] ring-1 ring-[#b45a0c]",
  },
  alarma: {
    texto: "#b83646",
    linea: "#d24b58",
    fondo: "#ffe4e5",
    valor: "#b83646",
    valorElegida: "#cb4151",
    pastilla:
      "rounded-md border border-[#972334]/30 bg-[#ffced1] px-1.5 py-px text-[#972334]",
    borde: "border-[#cb4151] ring-1 ring-[#cb4151]",
  },
  sindatos: {
    texto: "#546a78",
    linea: "#546a78",
    fondo: "transparent",
    valor: "#546a78",
    valorElegida: "#546a78",
    pastilla: "text-[#546a78]",
    borde: "border-[#546a78] ring-1 ring-[#546a78]",
  },
};

/** La temperatura de cabina que se busca, en °C. */
export const TEMPERATURA_CABINA = { min: 20, max: 30 };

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
    case "w":
      return "Calentamiento";
    default:
      return status ? `Status ${status.toUpperCase()}` : "Sin lectura";
  }
}

const CORTO: Record<string, string> = {
  "Alarma equipo": "Alarma",
  "Error de conexión": "Conexión",
  Mantenimiento: "Mant.",
  Calentamiento: "Calent.",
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
