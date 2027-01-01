import type {
  ExpressionSpecification,
  LayerSpecification,
  StyleSpecification,
} from "maplibre-gl";
import { withBasePath } from "@/lib/base-path";

// El mapa del ICA es CONTEXTO: dónde está cada estación. Lo que informa son los
// marcadores, así que el fondo va en tonos claros, con el agua y los parques
// apenas teñidos.
//
// Los datos son dos GeoJSON de public/mapa/, hechos por scripts/mapas.py y
// servidos por el portal: el navegador no le pide nada a otro sitio, y los colores
// se eligen acá.

/** Lo que cubren los datos: oeste, sur, este, norte. El mapa no sale de acá. */
export const ZONA: [number, number, number, number] = [
  -59.05, -34.98, -57.79, -34.28,
];

/** Desde qué zoom se piden las calles comunes: más lejos no se distinguen. */
export const ZOOM_CALLES = 12.5;

const COLOR = {
  fondo: "#f9fafb",
  agua: "#cfe6ea",
  verde: "#dbeadd",
  tren: "#b9c7cf",
  calle: "#dbe4e9",
  avenida: "#c3d0d8",
  autopista: "#a9bac4",
  borde: "#6f8794",
  texto: "#435b69",
};

// Sin `glyphs`, MapLibre escribe con las letras de la computadora: las del resto del
// portal, sin bajar ninguna.
const LETRA = ["Segoe UI", "Roboto", "Helvetica Neue", "Noto Sans", "Arial"];

const ATRIBUCION =
  '<a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">© OpenStreetMap, Overture Maps</a>';

type Clase =
  | "agua"
  | "verde"
  | "borde"
  | "calle"
  | "tren"
  | "avenida"
  | "principal"
  | "autopista";

/** Un ancho en píxeles que crece con el zoom: de lejos, a los 13 y a los 17. */
const ancho = (lejos: number, medio: number, cerca: number) =>
  [
    "interpolate",
    ["exponential", 1.4],
    ["zoom"],
    10,
    lejos,
    13,
    medio,
    17,
    cerca,
  ] as ExpressionSpecification;

const relleno = (clase: Clase, color: string): LayerSpecification => ({
  id: clase,
  type: "fill",
  source: "base",
  filter: ["==", ["get", "clase"], clase],
  paint: { "fill-color": color },
});

const linea = (
  clase: Clase,
  color: string,
  grosor: ExpressionSpecification,
  { source = "base", guion }: { source?: string; guion?: number[] } = {},
): LayerSpecification => ({
  id: clase,
  type: "line",
  source,
  filter: ["==", ["get", "clase"], clase],
  layout: { "line-cap": "round", "line-join": "round" },
  paint: {
    "line-color": color,
    "line-width": grosor,
    ...(guion && { "line-dasharray": guion }),
  },
});

const halo = {
  "text-color": COLOR.texto,
  "text-halo-color": COLOR.fondo,
  "text-halo-width": 1.5,
};

/** El nombre de una calle, escrito sobre ella. */
const nombreDeCalle = (
  id: string,
  source: string,
  clases: Clase[],
  minzoom: number,
): LayerSpecification => ({
  id,
  type: "symbol",
  source,
  minzoom,
  filter: ["in", ["get", "clase"], ["literal", clases]],
  layout: {
    "symbol-placement": "line",
    "symbol-spacing": 350,
    "text-field": ["get", "nombre"],
    "text-font": LETRA,
    "text-size": 11,
  },
  paint: halo,
});

/** El nombre de un partido o de un barrio. */
const nombreDeLugar = (
  clase: "partido" | "barrio",
  zoom: { minzoom?: number; maxzoom?: number },
): LayerSpecification => ({
  id: clase,
  type: "symbol",
  source: "base",
  ...zoom,
  filter: ["==", ["get", "clase"], clase],
  layout: {
    "text-field": ["get", "nombre"],
    "text-font": LETRA,
    "text-size": 12,
    "text-max-width": 7,
    "text-padding": 6,
  },
  paint: halo,
});

/** El estilo del mapa, sin las calles comunes. */
export const ESTILO: StyleSpecification = {
  version: 8,
  sources: {
    base: {
      type: "geojson",
      data: withBasePath("/mapa/ica.json"),
      attribution: ATRIBUCION,
    },
  },
  layers: [
    {
      id: "fondo",
      type: "background",
      paint: { "background-color": COLOR.fondo },
    },
    relleno("agua", COLOR.agua),
    relleno("verde", COLOR.verde),
    linea("tren", COLOR.tren, ancho(0.6, 1, 2), { guion: [3, 2] }),
    linea("avenida", COLOR.avenida, ancho(0.4, 1.4, 9)),
    linea("principal", COLOR.autopista, ancho(0.7, 1.9, 10)),
    linea("autopista", COLOR.autopista, ancho(1.2, 2.6, 12)),
    linea("borde", COLOR.borde, ancho(1.2, 1.6, 2)),
    nombreDeCalle(
      "nombre-avenida",
      "base",
      ["avenida", "principal", "autopista"],
      13,
    ),
    nombreDeLugar("partido", { maxzoom: 14 }),
    nombreDeLugar("barrio", { minzoom: 11.8, maxzoom: 15.5 }),
  ],
};

/** Las calles comunes, que se suman al acercarse: cada capa, debajo de otra. */
export const CALLES = {
  data: withBasePath("/mapa/ica-calles.json"),
  capas: [
    {
      capa: linea("calle", COLOR.calle, ancho(0.4, 0.9, 7), {
        source: "calles",
      }),
      debajoDe: "tren",
    },
    {
      capa: nombreDeCalle("nombre-calle", "calles", ["calle"], 15),
      debajoDe: "nombre-avenida",
    },
  ],
};
