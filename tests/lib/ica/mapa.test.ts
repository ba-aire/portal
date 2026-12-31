// @vitest-environment node
//
// El mapa del ICA (BAIRE-179): el estilo tiene que ser válido para MapLibre y pedir
// solo lo que hay en los archivos que hace scripts/mapas.py. Un filtro con una clase
// que no existe no da error: la capa queda vacía.
import { readFileSync } from "node:fs";
import path from "node:path";
import { validateStyleMin } from "@maplibre/maplibre-gl-style-spec";
import { describe, expect, it } from "vitest";
import { CALLES, ESTILO, ZONA } from "@/lib/ica/mapa";

const raiz = path.resolve(__dirname, "../../..");
const leer = (archivo: string) =>
  readFileSync(path.join(raiz, archivo), "utf8");

type Rasgo = {
  properties: { clase: string; nombre?: string };
  geometry: { type: string; coordinates: unknown[] };
};
const rasgos = (archivo: string): Rasgo[] =>
  JSON.parse(leer(`public/mapa/${archivo}`)).features;
const clases = (r: Rasgo[]) => new Set(r.map((x) => x.properties.clase));

const base = rasgos("ica.json");
const calles = rasgos("ica-calles.json");
const capasCalles = CALLES.capas.map(({ capa }) => capa);

describe("El estilo del mapa", () => {
  it("es válido, también con las calles sumadas", () => {
    expect(
      validateStyleMin({
        ...ESTILO,
        sources: {
          ...ESTILO.sources,
          calles: { type: "geojson", data: CALLES.data },
        },
        layers: [...ESTILO.layers, ...capasCalles],
      }),
    ).toEqual([]);
  });

  it("cada capa de calles va debajo de una que existe", () => {
    const ids = ESTILO.layers.map((c) => c.id);
    for (const { debajoDe } of CALLES.capas) expect(ids).toContain(debajoDe);
  });

  it("dibuja todas las clases de los archivos y ninguna de más", () => {
    const pedidas = (capas: typeof ESTILO.layers) =>
      new Set(
        capas.flatMap((c) => {
          const valor = "filter" in c ? (c.filter as unknown[])?.[2] : null;
          return Array.isArray(valor) ? valor[1] : valor ? [valor] : [];
        }),
      );
    expect(pedidas(ESTILO.layers)).toEqual(clases(base));
    expect(pedidas(capasCalles)).toEqual(clases(calles));
  });

  it("no le pide nada a otro sitio y lleva el crédito de la licencia", () => {
    const urls = JSON.stringify([ESTILO, CALLES]).match(/https?:\/\/[^"\\]+/g);
    expect(urls).toEqual(["https://www.openstreetmap.org/copyright"]);
    expect(JSON.stringify(ESTILO.sources)).toContain("© OpenStreetMap");
    expect(ESTILO.glyphs).toBeUndefined();
  });
});

describe("Los datos", () => {
  it("el mapa no sale de la zona con que se hicieron", () => {
    const [, zona] = leer("scripts/mapas.py").match(/^ZONA = (.+)$/m) ?? [];
    expect(zona?.split(", ").map(Number)).toEqual(ZONA);
  });

  it("los 48 barrios, y los partidos sin «Partido de»", () => {
    const nombres = (clase: string) =>
      base
        .filter((r) => r.properties.clase === clase)
        .map((r) => r.properties.nombre);
    expect(nombres("barrio")).toHaveLength(48);
    expect(nombres("partido")).toContain("Avellaneda");
    expect(nombres("partido").join()).not.toContain("Partido");
  });
});
