// @vitest-environment node
//
// GET /api/[location]/dias: los últimos 14 días cerrados de una estación y los
// límites de las normas, para el gráfico diario de /estaciones. Las guardas son las mismas
// que la del SSE (sesión y estación válida, porque el segmento baja al
// repositorio) y, si la consulta falla, un 500 sin el detalle del error.
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/auth-session", () => ({
  getSession: vi.fn(),
}));

vi.mock("@/lib/location/dias-repository", () => ({
  fetchDias: vi.fn(),
}));

import { GET } from "@/app/api/[location]/dias/route";
import { getSession } from "@/lib/auth-session";
import { fetchDias } from "@/lib/location/dias-repository";

const SESION = {
  userId: "1",
  userName: "Juan",
  email: "juan@example.com",
  role: "VIEWER",
};

const DIAS = {
  fechas: ["2026-12-24"],
  valores: { "24h": { pm10: [25] }, "8h": {}, "1h": {} },
  limites: [],
};

function pedido(location: string) {
  return [
    new Request(`http://localhost/api/${location}/dias`),
    { params: Promise.resolve({ location }) },
  ] as const;
}

describe("GET /api/[location]/dias", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(getSession).mockResolvedValue(SESION);
    vi.mocked(fetchDias).mockResolvedValue(DIAS as never);
  });

  it("sin sesión responde 401 y no consulta la base", async () => {
    vi.mocked(getSession).mockResolvedValue(null);
    const res = await GET(...pedido("cifa"));
    expect(res.status).toBe(401);
    expect(fetchDias).not.toHaveBeenCalled();
  });

  it("una estación que no existe responde 404 y no llega al repositorio", async () => {
    const res = await GET(...pedido("cifa'; DROP TABLE x;--"));
    expect(res.status).toBe(404);
    expect(fetchDias).not.toHaveBeenCalled();
  });

  it("devuelve los días de la estación, sin caché", async () => {
    const res = await GET(...pedido("catalinas"));
    expect(res.status).toBe(200);
    expect(res.headers.get("Cache-Control")).toBe("no-store");
    expect(await res.json()).toEqual(DIAS);
    expect(fetchDias).toHaveBeenCalledWith("catalinas");
  });

  it("si la consulta falla responde 500 sin exponer el error", async () => {
    const consola = vi.spyOn(console, "error").mockImplementation(() => {});
    vi.mocked(fetchDias).mockRejectedValue(
      new Error("password authentication failed"),
    );
    const res = await GET(...pedido("catalinas"));
    expect(res.status).toBe(500);
    const cuerpo = await res.json();
    expect(cuerpo).toEqual({ error: "No se pudieron leer los días" });
    expect(JSON.stringify(cuerpo)).not.toContain("password");
    expect(consola).toHaveBeenCalled();
    consola.mockRestore();
  });
});
