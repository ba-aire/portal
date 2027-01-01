import type { Estacion } from "@/lib/estaciones";

/** Dónde está una cabina, en grados (WGS84). */
export interface Posicion {
  lat: number;
  lon: number;
}

/** Las que tienen su posición cargada en airedb. */
export type Posiciones = Partial<Record<Estacion, Posicion>>;

/**
 * El mapa de la Ciudad de la lista de estaciones, dibujado por scripts/mapas.py: en
 * píxeles de 6 m desde el punto `oeste`, `norte`, y el recorte empieza en x, y. Si
 * allá cambia el recorte o la escala, cambian estos números (los compara el test).
 */
export const CIUDAD = {
  archivo: "/mapa/ciudad.svg",
  oeste: -58.533,
  norte: -34.58,
  metrosPorPx: 6,
  x: 3,
  y: -1012,
  ancho: 3038,
  alto: 3367,
};

const LATITUD_MEDIA = 34.62;
const METROS_POR_GRADO = 111320;

/** Dónde cae una cabina en el mapa de la Ciudad, en % de su ancho y de su alto. */
export function enCiudad({ lat, lon }: Posicion): { x: number; y: number } {
  const porGrado = METROS_POR_GRADO / CIUDAD.metrosPorPx;
  const escalaLon = Math.cos((LATITUD_MEDIA * Math.PI) / 180);
  const x = (lon - CIUDAD.oeste) * porGrado * escalaLon;
  const y = (CIUDAD.norte - lat) * porGrado;
  return {
    x: ((x - CIUDAD.x) / CIUDAD.ancho) * 100,
    y: ((y - CIUDAD.y) / CIUDAD.alto) * 100,
  };
}
