// @vitest-environment node
//
// Los mapas de /estaciones (BAIRE-177): las constantes de mapa.ts tienen que ser las
// del recorte con que scripts/mapa-estaciones.py dibujó los archivos. Si no, el punto
// de cada cabina cae en otro lado y no hay nada que lo avise.
import { readFileSync } from "node:fs";
import path from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  aPixeles,
  CALLES,
  CIUDAD,
  enCiudad,
  estaEnCalles,
} from "@/lib/location/mapa";

const { queryAiredb } = vi.hoisted(() => ({ queryAiredb: vi.fn() }));
vi.mock("@/db/airedb", () => ({ queryAiredb }));

import { fetchPosiciones } from "@/lib/location/posiciones";

const raiz = path.resolve(__dirname, "../../..");
const leer = (archivo: string) =>
  readFileSync(path.join(raiz, archivo), "utf8");

describe("Las constantes son las de los archivos", () => {
  it("el tamaño y el recorte de cada mapa", () => {
    // El viewBox va en décimas de píxel.
    expect(leer(`public${CALLES.archivo}`)).toContain(
      `width="${CALLES.ancho}" height="${CALLES.alto}" viewBox="0 0 ${CALLES.ancho * 10} ${CALLES.alto * 10}"`,
    );
    expect(leer(`public${CIUDAD.archivo}`)).toContain(
      `width="${CIUDAD.ancho}" height="${CIUDAD.alto}" viewBox="${CIUDAD.x * 10} ${CIUDAD.y * 10} ${CIUDAD.ancho * 10} ${CIUDAD.alto * 10}"`,
    );
  });

  it("la esquina y la escala con que se dibujaron", () => {
    const script = leer("scripts/mapa-estaciones.py");
    const [, oeste, este, norte, sur] =
      script.match(/^OESTE, ESTE, NORTE, SUR = (.+), (.+), (.+), (.+)$/m) ?? [];
    expect(Number(oeste)).toBe(CALLES.oeste);
    expect(Number(norte)).toBe(CALLES.norte);
    expect(script).toContain(`METROS_POR_PX = ${CALLES.metrosPorPx}\n`);
    // La cuenta del portal lleva la otra esquina al otro extremo del mapa.
    const { x, y } = aPixeles({ lat: Number(sur), lon: Number(este) });
    expect(Math.round(x)).toBe(CALLES.ancho);
    expect(Math.round(y)).toBe(CALLES.alto);
  });

  it("los archivos llevan el crédito que pide la licencia", () => {
    for (const { archivo } of [CALLES, CIUDAD]) {
      expect(leer(`public${archivo}`)).toContain(
        "© OpenStreetMap contributors (ODbL)",
      );
    }
  });
});

describe("Dónde cae una cabina", () => {
  it("en el mapa de la Ciudad, en % desde arriba a la izquierda", () => {
    // El Obelisco: al este del centro de la Ciudad y a media altura.
    const { x, y } = enCiudad({ lat: -34.6037, lon: -58.3816 });
    expect(x).toBeGreaterThan(70);
    expect(x).toBeLessThan(80);
    expect(y).toBeGreaterThan(38);
    expect(y).toBeLessThan(48);
  });

  it("una que quedó afuera del recorte no tiene calles", () => {
    expect(estaEnCalles({ lat: -34.6037, lon: -58.3816 })).toBe(true);
    expect(estaEnCalles({ lat: -34.92, lon: -57.95 })).toBe(false);
    expect(estaEnCalles({ lat: -34.6, lon: -58.6 })).toBe(false);
  });
});

describe("fetchPosiciones", () => {
  beforeEach(() => queryAiredb.mockReset());

  it("arma una por estación y descarta las que el portal no conoce", async () => {
    queryAiredb.mockResolvedValue([
      { codigo: "cifa", lat: -34.66, lon: -58.46 },
      { codigo: "otra", lat: -34.5, lon: -58.4 },
    ]);
    expect(await fetchPosiciones()).toEqual({
      cifa: { lat: -34.66, lon: -58.46 },
    });
    expect(queryAiredb.mock.calls[0][0]).toContain("dim.sites");
  });
});
