// Las calles del encabezado de /estaciones (BAIRE-177).
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { MapaEncabezado } from "@/app/(main)/estaciones/components/mapa";
import { CALLES } from "@/lib/location/mapa";

const encabezado = (posicion?: { lat: number; lon: number }) => {
  const nodo = document.createElement("div");
  nodo.innerHTML = renderToStaticMarkup(<MapaEncabezado posicion={posicion} />);
  return nodo;
};

describe("MapaEncabezado", () => {
  it("corre el mapa hasta que la cabina queda debajo del punto", () => {
    // En la esquina del recorte: su píxel es el 0, 0 del archivo.
    const nodo = encabezado({ lat: CALLES.norte, lon: CALLES.oeste });
    const estilo = nodo
      .querySelector("[data-mapa-encabezado]")
      ?.getAttribute("style");
    expect(estilo).toContain(
      `calc(50% + ${Math.round(CALLES.ancho / 2)}px) 40px`,
    );
    expect(
      nodo.querySelector("[data-mapa-encabezado] span")?.getAttribute("style"),
    ).toBe("top:40px");
  });

  it("es un adorno para los lectores de pantalla, con el crédito a la vista", () => {
    const nodo = encabezado({ lat: -34.61, lon: -58.44 });
    expect(
      nodo.querySelector("[data-mapa-encabezado]")?.getAttribute("aria-hidden"),
    ).toBe("true");
    const credito = nodo.querySelector("a");
    expect(credito?.textContent).toBe("© OpenStreetMap, Overture Maps");
    expect(credito?.getAttribute("href")).toBe(
      "https://www.openstreetmap.org/copyright",
    );
    expect(credito?.closest("[aria-hidden]")).toBeNull();
  });

  it("sin posición, o con una fuera del mapa, no hay calles ni crédito", () => {
    expect(encabezado().innerHTML).toBe("");
    expect(encabezado({ lat: -34.92, lon: -57.95 }).innerHTML).toBe("");
  });
});
