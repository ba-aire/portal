// La leyenda del mapa del ICA se puede ocultar, para que no tape el mapa.
// Oculta deja el botón con la tira de colores, y la elección se recuerda en el
// navegador de cada usuario; sin almacenamiento, arranca abierta y anda igual.
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Leyenda } from "@/app/(main)/ica/components/leyenda";

// biome-ignore lint/suspicious/noExplicitAny: bandera de React para act() fuera de un runner propio
(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;

const CATEGORIAS = [
  { categoria: 1, nombre: "Buena", color_hex: "#00E400" },
  { categoria: 2, nombre: "Moderada", color_hex: "#FFFF00" },
];

let contenedor: HTMLDivElement;
let raiz: Root;

function montar() {
  act(() => {
    raiz.render(<Leyenda indice="EPA" categorias={CATEGORIAS} />);
  });
}

const boton = () => contenedor.querySelector("button") as HTMLButtonElement;
const lista = () =>
  contenedor.querySelector("ul")?.parentElement as HTMLElement;

describe("Leyenda", () => {
  beforeEach(() => {
    window.localStorage.clear();
    contenedor = document.createElement("div");
    document.body.appendChild(contenedor);
    raiz = createRoot(contenedor);
  });

  afterEach(() => {
    act(() => raiz.unmount());
    contenedor.remove();
    vi.restoreAllMocks();
  });

  it("arranca abierta, con las categorías y sus tramos", () => {
    montar();

    expect(boton().getAttribute("aria-expanded")).toBe("true");
    expect(lista().hidden).toBe(false);
    expect(contenedor.textContent).toContain("Moderada");
    expect(contenedor.textContent).toContain("51–100");
  });

  it("el botón la oculta y la vuelve a mostrar", () => {
    montar();

    act(() => boton().click());
    expect(boton().getAttribute("aria-expanded")).toBe("false");
    expect(lista().hidden).toBe(true);

    act(() => boton().click());
    expect(boton().getAttribute("aria-expanded")).toBe("true");
    expect(lista().hidden).toBe(false);
  });

  it("recuerda que se ocultó", () => {
    montar();
    act(() => boton().click());
    act(() => raiz.unmount());

    raiz = createRoot(contenedor);
    montar();

    expect(boton().getAttribute("aria-expanded")).toBe("false");
  });

  it("sin almacenamiento, arranca abierta y el botón anda igual", () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("bloqueado");
    });
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("bloqueado");
    });
    montar();

    expect(boton().getAttribute("aria-expanded")).toBe("true");
    act(() => boton().click());
    expect(boton().getAttribute("aria-expanded")).toBe("false");
  });
});
