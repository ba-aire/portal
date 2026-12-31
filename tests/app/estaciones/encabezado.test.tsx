// El encabezado de /estaciones (BAIRE-175): de cuándo es lo que se ve, la bajada y
// la lista para pasar a otra estación.
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  EncabezadoEstacion,
  EnVivo,
} from "@/app/(main)/estaciones/components/encabezado";
import type { Posiciones } from "@/lib/location/mapa";

const RECIBIDO = new Date("2026-12-31T14:20:05.000Z").getTime();
const POSICIONES = {
  centenario: { lat: -34.61, lon: -58.44 },
  catalinas: { lat: -34.63, lon: -58.37 },
  cifa: { lat: -34.66, lon: -58.46 },
};
const encabezado = (
  recibido: number | null,
  posiciones: Posiciones | null = null,
  bajada = "Zona mixta",
) => (
  <EncabezadoEstacion
    location="catalinas"
    posiciones={posiciones}
    bajada={bajada}
    recibido={recibido}
    cortado={false}
    vista="lecturas"
    onVista={() => {}}
  />
);

describe("De cuándo es lo que se ve", () => {
  it("en vivo va con la hora, que no se anuncia cada segundo", () => {
    const html = renderToStaticMarkup(
      <EnVivo cortado={false} recibido={RECIBIDO} />,
    );
    expect(html).toContain("En vivo");
    expect(html).toContain("<time");
    const nodo = document.createElement("div");
    nodo.innerHTML = html;
    expect(nodo.querySelector('[role="status"]')?.textContent).toBe("En vivo");
  });

  it("sin conexión dice de qué hora son los datos, sin reloj al lado", () => {
    const html = renderToStaticMarkup(<EnVivo cortado recibido={RECIBIDO} />);
    expect(html).toContain("Sin conexión · datos de las 11:20");
    expect(html).not.toContain("<time");
    expect(html).not.toContain("En vivo");
  });

  it("antes de la primera lectura queda solo el título", () => {
    const html = renderToStaticMarkup(encabezado(null));
    expect(html).toContain("Estación La Boca");
    expect(html).not.toContain("En vivo");
    expect(html).not.toContain("Frentes");
  });
});

describe("La bajada", () => {
  it("dice de qué zona es, aun antes de la primera lectura", () => {
    const html = renderToStaticMarkup(encabezado(null));
    expect(html).toMatch(/<\/h1><p[^>]*>Zona mixta<\/p>/);
  });

  it("si no se pudo leer, no deja un renglón vacío", () => {
    expect(renderToStaticMarkup(encabezado(RECIBIDO, null, ""))).not.toContain(
      "<p ",
    );
  });
});

describe("La lista de estaciones", () => {
  let raiz: Root;
  let caja: HTMLDivElement;
  beforeEach(() => {
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        Response.json({ cordoba: { alarma: 1, sinLectura: 2 } }),
      ),
    );
    caja = document.body.appendChild(document.createElement("div"));
    raiz = createRoot(caja);
  });
  afterEach(async () => {
    await act(async () => raiz.unmount());
    caja.remove();
    vi.unstubAllGlobals();
  });

  const abrir = async () => {
    const boton = caja.querySelector<HTMLButtonElement>("h1 button");
    await act(async () => {
      boton?.focus();
      boton?.dispatchEvent(
        new KeyboardEvent("keydown", { key: "Enter", bubbles: true }),
      );
    });
  };

  it("pide los avisos al abrirse y lleva a cada estación", async () => {
    await act(async () => raiz.render(encabezado(RECIBIDO)));
    expect(fetch).not.toHaveBeenCalled();
    await abrir();
    expect(fetch).toHaveBeenCalledTimes(1);
    const links = [...document.querySelectorAll('a[role="menuitem"]')];
    expect(links.map((l) => l.getAttribute("href"))).toEqual([
      "/estaciones/centenario",
      "/estaciones/catalinas",
      "/estaciones/cordoba",
      "/estaciones/cifa",
    ]);
    expect(
      links.filter((l) => l.getAttribute("aria-current") === "page"),
    ).toEqual([links[1]]);
    expect(links[2].textContent).toBe(
      "Córdoba1 equipo en alarma, 2 sin lectura",
    );
    // Sin las posiciones la lista funciona igual, sin mapa.
    expect(document.querySelector('[role="menu"] [aria-hidden] a')).toBeNull();
  });

  it("con las posiciones, un mapa con las cabinas que la tienen cargada", async () => {
    await act(async () => raiz.render(encabezado(RECIBIDO, POSICIONES)));
    await abrir();
    const mapa = document.querySelector('[role="menu"] > [aria-hidden]');
    const puntos = [...(mapa?.querySelectorAll('a[href^="/est"]') ?? [])];
    expect(puntos.map((p) => p.textContent)).toEqual([
      "Centenario",
      "La Boca",
      "CIFA",
    ]);
    expect(mapa?.textContent).toContain("© OpenStreetMap");
    // Repite la lista: no suma paradas al teclado.
    for (const link of mapa?.querySelectorAll("a") ?? []) {
      expect(link.tabIndex).toBe(-1);
    }
    expect(document.querySelectorAll('a[role="menuitem"]')).toHaveLength(4);
  });
});
