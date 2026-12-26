// @vitest-environment node
//
// GET /api/[location]/historia: la última hora y los últimos 7 días de una
// estación, para las curvas de /estaciones. Las guardas son las mismas
// que la del SSE (sesión y estación válida, porque el segmento baja al
// repositorio) y, si la consulta falla, un 500 sin el detalle del error.
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/auth-session", () => ({
  getSession: vi.fn(),
}));

vi.mock("@/lib/location/historia-repository", () => ({
  fetchHistoria: vi.fn(),
}));

import { GET } from "@/app/api/[location]/historia/route";
import { getSession } from "@/lib/auth-session";
import { fetchHistoria } from "@/lib/location/historia-repository";

const SESION = {
  userId: "1",
  userName: "Juan",
  email: "juan@example.com",
  role: "VIEWER",
};

const HISTORIA = {
  minutos: {
    co: [{ t: "2026-12-02T18:00:00.000Z", valores: { co: 0.5 }, estado: "ok" }],
  },
  horas: {
    desde: "2026-12-02T17:00:00.000Z",
    valores: { pm10: [25] },
    enAlarma: {},
  },
};

function pedido(location: string) {
  return [
    new Request(`http://localhost/api/${location}/historia`),
    { params: Promise.resolve({ location }) },
  ] as const;
}

describe("GET /api/[location]/historia", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(getSession).mockResolvedValue(SESION);
    vi.mocked(fetchHistoria).mockResolvedValue(HISTORIA as never);
  });

  it("sin sesión responde 401 y no consulta la base", async () => {
    vi.mocked(getSession).mockResolvedValue(null);
    const res = await GET(...pedido("cifa"));
    expect(res.status).toBe(401);
    expect(fetchHistoria).not.toHaveBeenCalled();
  });

  it("una estación que no existe responde 404 y no llega al repositorio", async () => {
    const res = await GET(...pedido("cifa'; DROP TABLE x;--"));
    expect(res.status).toBe(404);
    expect(fetchHistoria).not.toHaveBeenCalled();
  });

  it("devuelve la historia de la estación, sin caché", async () => {
    const res = await GET(...pedido("catalinas"));
    expect(res.status).toBe(200);
    expect(res.headers.get("Cache-Control")).toBe("no-store");
    expect(await res.json()).toEqual(HISTORIA);
    expect(fetchHistoria).toHaveBeenCalledWith("catalinas");
  });

  it("si la consulta falla responde 500 sin exponer el error", async () => {
    const consola = vi.spyOn(console, "error").mockImplementation(() => {});
    vi.mocked(fetchHistoria).mockRejectedValue(
      new Error("password authentication failed"),
    );
    const res = await GET(...pedido("catalinas"));
    expect(res.status).toBe(500);
    const cuerpo = await res.json();
    expect(cuerpo).toEqual({ error: "No se pudo leer la historia" });
    expect(JSON.stringify(cuerpo)).not.toContain("password");
    expect(consola).toHaveBeenCalled();
    consola.mockRestore();
  });
});
