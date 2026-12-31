import type { Estacion } from "@/lib/estaciones";

/** Dónde está una cabina, en grados (WGS84). */
export interface Posicion {
  lat: number;
  lon: number;
}

/** Las que tienen su posición cargada en airedb. */
export type Posiciones = Partial<Record<Estacion, Posicion>>;

// Los dos mapas de public/mapa/, dibujados por scripts/mapa-estaciones.py: si allá
// cambian el recorte o la escala, cambian estos números (los compara el test).

/** Las calles del encabezado: 6 m por píxel, desde su esquina de arriba a la izquierda. */
export const CALLES = {
  archivo: "/mapa/calles.svg",
  oeste: -58.533,
  norte: -34.58,
  metrosPorPx: 6,
  ancho: 3939,
  alto: 1763,
};

/** La Ciudad entera, en los mismos píxeles que las calles: su recorte empieza en x, y. */
export const CIUDAD = {
  archivo: "/mapa/ciudad.svg",
  x: 3,
  y: -1012,
  ancho: 3038,
  alto: 3367,
};

const LATITUD_MEDIA = 34.62;
const METROS_POR_GRADO = 111320;

/** De grados a píxeles del mapa de calles. */
export function aPixeles({ lat, lon }: Posicion): { x: number; y: number } {
  const porGrado = METROS_POR_GRADO / CALLES.metrosPorPx;
  const escalaLon = Math.cos((LATITUD_MEDIA * Math.PI) / 180);
  return {
    x: (lon - CALLES.oeste) * porGrado * escalaLon,
    y: (CALLES.norte - lat) * porGrado,
  };
}

/** Dónde cae en el mapa de la Ciudad, en % de su ancho y de su alto. */
export function enCiudad(posicion: Posicion): { x: number; y: number } {
  const { x, y } = aPixeles(posicion);
  return {
    x: ((x - CIUDAD.x) / CIUDAD.ancho) * 100,
    y: ((y - CIUDAD.y) / CIUDAD.alto) * 100,
  };
}

/** Si el mapa de calles la tiene: una cabina de otro lado queda sin él. */
export function estaEnCalles(posicion: Posicion): boolean {
  const { x, y } = aPixeles(posicion);
  return x >= 0 && x <= CALLES.ancho && y >= 0 && y <= CALLES.alto;
}
