// @vitest-environment node
//
// El mapa de la Ciudad de la lista de estaciones (BAIRE-177): las constantes de
// mapa.ts tienen que ser las del recorte con que scripts/mapas.py lo dibujó. Si no,
// el punto de cada cabina cae en otro lado y no hay nada que lo avise.
import { readFileSync } from "node:fs";
import path from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { CIUDAD, enCiudad } from "@/lib/location/mapa";

const { queryAiredb } = vi.hoisted(() => ({ queryAiredb: vi.fn() }));
vi.mock("@/db/airedb", () => ({ queryAiredb }));

import { fetchPosiciones } from "@/lib/location/posiciones";

const raiz = path.resolve(__dirname, "../../..");
const leer = (archivo: string) =>
  readFileSync(path.join(raiz, archivo), "utf8");

const svg = leer(`public${CIUDAD.archivo}`);

describe("Las constantes son las del archivo", () => {
  it("el tamaño y el recorte", () => {
    // El viewBox va en décimas de píxel.
    expect(svg).toContain(
      `width="${CIUDAD.ancho}" height="${CIUDAD.alto}" viewBox="${CIUDAD.x * 10} ${CIUDAD.y * 10} ${CIUDAD.ancho * 10} ${CIUDAD.alto * 10}"`,
    );
  });

  it("el punto de partida y la escala con que se dibujó", () => {
    const script = leer("scripts/mapas.py");
    expect(script).toContain(
      `OESTE, NORTE = ${CIUDAD.oeste}, ${CIUDAD.norte}\n`,
    );
    expect(script).toContain(`METROS_POR_PX = ${CIUDAD.metrosPorPx}\n`);
  });

  it("lleva el crédito que pide la licencia", () => {
    expect(svg).toContain("© OpenStreetMap contributors (ODbL)");
  });
});

describe("enCiudad", () => {
  it("dónde cae una cabina, en % desde arriba a la izquierda", () => {
    // El Obelisco: al este del centro de la Ciudad y a media altura.
    const { x, y } = enCiudad({ lat: -34.6037, lon: -58.3816 });
    expect(x).toBeGreaterThan(70);
    expect(x).toBeLessThan(80);
    expect(y).toBeGreaterThan(38);
    expect(y).toBeLessThan(48);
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
