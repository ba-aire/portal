// @vitest-environment node
//
// La ruta del calendario de una estación: sesión, un índice y una estación que
// existan (sin defaults), y un error interno que no le cuente la base al
// cliente.
import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/auth-session", () => ({
  getSession: vi.fn(),
}));

vi.mock("@/lib/ica/service", () => ({
  getIcaDiario: vi.fn(),
}));

import { GET } from "@/app/api/ica/diario/route";
import { getSession } from "@/lib/auth-session";
import { getIcaDiario } from "@/lib/ica/service";

const SESION = {
  userId: "1",
  userName: "Juan",
  email: "juan@example.com",
  role: "VIEWER",
};

function pedido(query = "") {
  return new NextRequest(`http://localhost/api/ica/diario${query}`);
}

describe("GET /api/ica/diario", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(getSession).mockResolvedValue(SESION);
    vi.mocked(getIcaDiario).mockResolvedValue({
      indice: "EPA",
      estacion: "centenario",
      desde: "2026-11-02",
      hoy: "2026-12-01",
      dias: [],
    });
  });

  it("responde 401 sin sesión, sin tocar la base", async () => {
    vi.mocked(getSession).mockResolvedValue(null);

    const res = await GET(pedido("?indice=EPA&estacion=centenario"));

    expect(res.status).toBe(401);
    expect(getIcaDiario).not.toHaveBeenCalled();
  });

  it("pide el índice diario de la estación", async () => {
    const res = await GET(pedido("?indice=EEA&estacion=cifa"));

    expect(res.status).toBe(200);
    expect(getIcaDiario).toHaveBeenCalledWith("EEA", "cifa");
  });

  it.each([
    "?estacion=centenario",
    "?indice=WHO&estacion=centenario",
    "?indice=EPA",
    "?indice=EPA&estacion=palermo",
    "?indice=EPA&estacion=centenario'--",
  ])("responde 400 con %j", async (query) => {
    const res = await GET(pedido(query));

    expect(res.status).toBe(400);
    expect(getIcaDiario).not.toHaveBeenCalled();
  });

  it("un error interno es un 500 genérico, sin el mensaje de la base", async () => {
    vi.mocked(getIcaDiario).mockRejectedValue(
      new Error('relation "gold.v_ica_diario" does not exist'),
    );
    vi.spyOn(console, "error").mockImplementation(() => {});

    const res = await GET(pedido("?indice=EPA&estacion=centenario"));

    expect(res.status).toBe(500);
    expect(JSON.stringify(await res.json())).not.toContain("v_ica_diario");
  });
});
