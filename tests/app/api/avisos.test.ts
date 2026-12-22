// @vitest-environment node
//
// GET /api/estaciones/avisos: los avisos del menú. Con sesión, sin caché, y un
// 500 sin el detalle del error si falla la consulta.
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/auth-session", () => ({ getSession: vi.fn() }));
vi.mock("@/lib/location/avisos-repository", () => ({ fetchAvisos: vi.fn() }));

import { GET } from "@/app/api/estaciones/avisos/route";
import { getSession } from "@/lib/auth-session";
import { fetchAvisos } from "@/lib/location/avisos-repository";

const AVISOS = { catalinas: { alarma: 1, sinLectura: 0 } };

describe("GET /api/estaciones/avisos", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(getSession).mockResolvedValue({ userId: "1" } as never);
    vi.mocked(fetchAvisos).mockResolvedValue(AVISOS);
  });

  it("sin sesión responde 401 y no consulta la base", async () => {
    vi.mocked(getSession).mockResolvedValue(null);
    expect((await GET()).status).toBe(401);
    expect(fetchAvisos).not.toHaveBeenCalled();
  });

  it("devuelve los avisos sin caché", async () => {
    const res = await GET();
    expect(res.headers.get("Cache-Control")).toBe("no-store");
    expect(await res.json()).toEqual(AVISOS);
  });

  it("si falla responde 500 sin exponer el error", async () => {
    const consola = vi.spyOn(console, "error").mockImplementation(() => {});
    vi.mocked(fetchAvisos).mockRejectedValue(new Error("password failed"));
    const res = await GET();
    expect(res.status).toBe(500);
    expect(JSON.stringify(await res.json())).not.toContain("password");
    consola.mockRestore();
  });
});
