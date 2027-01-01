import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { leer, SESION_VENCIDA, useLectura } from "@/hooks/useLectura";

// React pide esta marca para que `act` funcione fuera de una librería de tests.
(globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true;

type Lectura = ReturnType<typeof useLectura<string>>;
let raiz: Root;
let actual: Lectura;

function Prueba({ pedido }: { pedido: () => Promise<string> }) {
  actual = useLectura(pedido);
  return null;
}
const dibujar = (pedido: () => Promise<string>) =>
  act(async () => raiz.render(createElement(Prueba, { pedido })));
const volver = () =>
  act(async () => {
    vi.advanceTimersByTime(5000);
    window.dispatchEvent(new Event("focus"));
    document.dispatchEvent(new Event("visibilitychange"));
  });

beforeEach(() => {
  vi.useFakeTimers();
  raiz = createRoot(document.createElement("div"));
});
afterEach(async () => {
  await act(async () => raiz.unmount());
  document.body.innerHTML = "";
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("useLectura", () => {
  it("lee al entrar y una sola vez cada vez que se vuelve", async () => {
    const pedido = vi.fn().mockResolvedValue("a");
    await dibujar(pedido);
    expect(actual).toMatchObject({ datos: "a", error: null, cargando: false });
    expect(pedido).toHaveBeenCalledTimes(1);
    // Vuelven los dos eventos juntos (foco y visibilidad): una lectura.
    await volver();
    expect(pedido).toHaveBeenCalledTimes(2);
  });

  it("al volver no muestra «cargando»: lo que hay queda hasta lo nuevo", async () => {
    let responder = (_: string) => {};
    const pedido = vi
      .fn()
      .mockResolvedValueOnce("a")
      .mockReturnValueOnce(new Promise<string>((r) => (responder = r)));
    await dibujar(pedido);
    await volver();
    expect(actual).toMatchObject({ datos: "a", cargando: false });
    await act(async () => responder("b"));
    expect(actual.datos).toBe("b");
  });

  it.each(["dialog", "alertdialog", "listbox"])(
    "no recarga con un %s abierto",
    async (role) => {
      const pedido = vi.fn().mockResolvedValue("a");
      await dibujar(pedido);
      document.body.innerHTML = `<div role="${role}"></div>`;
      await volver();
      expect(pedido).toHaveBeenCalledTimes(1);
    },
  );

  it("descarta la respuesta vieja que llega después de la nueva", async () => {
    let tarde = (_: string) => {};
    await dibujar(() => new Promise<string>((r) => (tarde = r)));
    await dibujar(async () => "filtro nuevo");
    await act(async () => tarde("filtro de antes"));
    expect(actual.datos).toBe("filtro nuevo");
  });

  it("si falla deja los datos y el motivo, y reintentar lo limpia", async () => {
    const pedido = vi
      .fn()
      .mockResolvedValueOnce("a")
      .mockRejectedValueOnce(new Error("Sin red"))
      .mockResolvedValueOnce("b");
    await dibujar(pedido);
    await volver();
    expect(actual).toMatchObject({ datos: "a", error: "Sin red" });
    await act(async () => actual.reintentar());
    expect(actual).toMatchObject({ datos: "b", error: null, cargando: false });
  });

  it("deja de escuchar al salir de la página", async () => {
    const pedido = vi.fn().mockResolvedValue("a");
    await dibujar(pedido);
    await act(async () => raiz.render(null));
    await volver();
    expect(pedido).toHaveBeenCalledTimes(1);
  });
});

describe("leer", () => {
  const responde = (cuerpo: unknown, status: number) =>
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValue(new Response(JSON.stringify(cuerpo), { status })),
    );

  it("dice por qué no se pudo leer", async () => {
    responde({ error: "No autorizado" }, 401);
    await expect(leer("/api/cargas")).rejects.toThrow(SESION_VENCIDA);
    responde({ error: "Error interno al listar" }, 500);
    await expect(leer("/api/cargas")).rejects.toThrow(
      "Error interno al listar",
    );
    vi.stubGlobal(
      "fetch",
      vi.fn().mockRejectedValue(new TypeError("Failed to fetch")),
    );
    await expect(leer("/api/cargas")).rejects.toThrow("No se pudo conectar");
  });
});
