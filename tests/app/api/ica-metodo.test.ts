// @vitest-environment node
//
// La ruta del modal "Cómo se calcula": sesión, un índice que exista (sin caer
// a uno por defecto) y un error interno que no le cuente la base al cliente.
import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/auth-session", () => ({
  getSession: vi.fn(),
}));

vi.mock("@/lib/ica/service", () => ({
  getMetodo: vi.fn(),
}));

import { GET } from "@/app/api/ica/metodo/route";
import { getSession } from "@/lib/auth-session";
import { getMetodo } from "@/lib/ica/service";

const SESION = {
  userId: "1",
  userName: "Juan",
  email: "juan@example.com",
  role: "VIEWER",
};

function pedido(query = "") {
  return new NextRequest(`http://localhost/api/ica/metodo${query}`);
}

describe("GET /api/ica/metodo", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(getSession).mockResolvedValue(SESION);
    vi.mocked(getMetodo).mockResolvedValue({
      indice: "EPA",
      categorias: [],
      columnas: [],
      conversion: [],
      estaciones: [],
    });
  });

  it("responde 401 sin sesión, sin tocar la base", async () => {
    vi.mocked(getSession).mockResolvedValue(null);

    const res = await GET(pedido("?indice=EPA"));

    expect(res.status).toBe(401);
    expect(getMetodo).not.toHaveBeenCalled();
  });

  it.each(["EPA", "EEA"] as const)("acepta el índice %s", async (indice) => {
    const res = await GET(pedido(`?indice=${indice}`));

    expect(res.status).toBe(200);
    expect(getMetodo).toHaveBeenCalledWith(indice);
  });

  // El modal pide siempre el índice en pantalla: sin él, es un error del
  // cliente y no se le contesta con el de referencia.
  it.each(["", "?indice=", "?indice=epa", "?indice=WHO"])(
    "responde 400 con %j",
    async (query) => {
      const res = await GET(pedido(query));

      expect(res.status).toBe(400);
      expect(getMetodo).not.toHaveBeenCalled();
    },
  );

  it("un error interno es un 500 genérico, sin el mensaje de la base", async () => {
    vi.mocked(getMetodo).mockRejectedValue(
      new Error('relation "indice.epa_aqi" does not exist'),
    );
    vi.spyOn(console, "error").mockImplementation(() => {});

    const res = await GET(pedido("?indice=EEA"));
    const cuerpo = await res.json();

    expect(res.status).toBe(500);
    expect(JSON.stringify(cuerpo)).not.toContain("indice.epa_aqi");
  });
});
