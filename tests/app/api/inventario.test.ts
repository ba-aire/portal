// @vitest-environment node
//
// Las rutas del inventario: quién entra (sesión para leer, EDITOR o ADMIN
// vigente para escribir), qué se rechaza con 400 antes de tocar la base, y qué
// se le cuenta al cliente cuando la base dice que no (un 400 con su mensaje) o
// cuando falla otra cosa (un 500 genérico). Mismo patrón que revisiones.test.ts.
import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/auth-session", () => ({ getSession: vi.fn() }));
vi.mock("@/lib/inventario/repository", () => ({
  listarInstrumentos: vi.fn(),
  darDeAlta: vi.fn(),
  listarMovimientos: vi.fn(),
  registrarMovimiento: vi.fn(),
  anularMovimiento: vi.fn(),
  historiaDeEquipo: vi.fn(),
}));
vi.mock("@/lib/revision/service", async (original) => ({
  ...(await original<typeof import("@/lib/revision/service")>()),
  puedeRevisar: vi.fn(),
}));

import { GET as historia } from "@/app/api/inventario/historia/route";
import {
  POST as alta,
  GET as instrumentos,
} from "@/app/api/inventario/instrumentos/route";
import { POST as anular } from "@/app/api/inventario/movimientos/[id]/anular/route";
import {
  POST as movimiento,
  GET as movimientos,
} from "@/app/api/inventario/movimientos/route";
import { getSession } from "@/lib/auth-session";
import {
  anularMovimiento,
  darDeAlta,
  historiaDeEquipo,
  listarInstrumentos,
  listarMovimientos,
  registrarMovimiento,
} from "@/lib/inventario/repository";
import { puedeRevisar } from "@/lib/revision/service";

const SESION = {
  userId: "1",
  userName: "Ana",
  email: "ana@example.com",
  role: "EDITOR",
};
const INSTANTE = "2026-10-01T15:00:00-03:00";
const MOTIVO = "Llega de fábrica con su certificado";
const ALTA = {
  marca: "THERMO",
  modelo: "42i",
  serie: "CM1",
  cadencia_seg: 5,
  instante: INSTANTE,
  motivo: MOTIVO,
};
const INSTALAR = {
  tipo: "instalacion",
  instrument_id: 3,
  destino: { station_code: "cifa", measurement: "o3" },
  instante: INSTANTE,
  motivo: MOTIVO,
};

const URL_BASE = "http://localhost/api/inventario";
const get = (ruta: string) => new NextRequest(`${URL_BASE}${ruta}`);
const post = (ruta: string, cuerpo: unknown) =>
  new NextRequest(`${URL_BASE}${ruta}`, {
    method: "POST",
    body: typeof cuerpo === "string" ? cuerpo : JSON.stringify(cuerpo),
  });
const ctx = (id: string) => ({ params: Promise.resolve({ id }) });
const pgError = (code: string, message: string) =>
  Object.assign(new Error(message), { code });
const cuerpo = async (r: Response) => (await r.json()) as { error?: string };

// Las tres escrituras, para correr los mismos chequeos de permiso sobre todas.
const ESCRITURAS = [
  ["el alta", () => alta(post("/instrumentos", ALTA))],
  ["un movimiento", () => movimiento(post("/movimientos", INSTALAR))],
  [
    "una anulación",
    () => anular(post("/movimientos/7/anular", { motivo: MOTIVO }), ctx("7")),
  ],
] as const;

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(getSession).mockResolvedValue(SESION);
  vi.mocked(puedeRevisar).mockResolvedValue(true);
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("GET /api/inventario/instrumentos", () => {
  it("401 sin sesión, sin tocar la base", async () => {
    vi.mocked(getSession).mockResolvedValue(null);
    expect((await instrumentos()).status).toBe(401);
    expect(listarInstrumentos).not.toHaveBeenCalled();
  });

  it("200 para un VIEWER: leer lo puede cualquiera con sesión", async () => {
    vi.mocked(getSession).mockResolvedValue({ ...SESION, role: "VIEWER" });
    vi.mocked(listarInstrumentos).mockResolvedValue([]);
    const res = await instrumentos();
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual([]);
  });

  it("500 genérico si la base falla", async () => {
    vi.mocked(listarInstrumentos).mockRejectedValue(new Error("se cayó"));
    const res = await instrumentos();
    expect(res.status).toBe(500);
    expect((await cuerpo(res)).error).not.toContain("se cayó");
  });
});

describe("GET /api/inventario/movimientos", () => {
  it("401 sin sesión", async () => {
    vi.mocked(getSession).mockResolvedValue(null);
    expect(
      (await movimientos(get("/movimientos?instrument_id=3"))).status,
    ).toBe(401);
  });

  it("400 sin equipo: el log completo no se lista", async () => {
    expect((await movimientos(get("/movimientos"))).status).toBe(400);
    expect(listarMovimientos).not.toHaveBeenCalled();
  });

  it("200 con el log del equipo pedido", async () => {
    vi.mocked(listarMovimientos).mockResolvedValue([]);
    const res = await movimientos(get("/movimientos?instrument_id=3"));
    expect(res.status).toBe(200);
    expect(listarMovimientos).toHaveBeenCalledWith({ instrument_id: 3 });
  });

  it("500 genérico si la base falla", async () => {
    vi.mocked(listarMovimientos).mockRejectedValue(new Error("se cayó"));
    expect(
      (await movimientos(get("/movimientos?instrument_id=3"))).status,
    ).toBe(500);
  });
});

describe("GET /api/inventario/historia", () => {
  it("401 sin sesión", async () => {
    vi.mocked(getSession).mockResolvedValue(null);
    expect((await historia(get("/historia?instrument_id=3"))).status).toBe(401);
    expect(historiaDeEquipo).not.toHaveBeenCalled();
  });

  it("400 sin equipo", async () => {
    expect((await historia(get("/historia"))).status).toBe(400);
    expect(historiaDeEquipo).not.toHaveBeenCalled();
  });

  it("200 con los sitios y estados del equipo pedido", async () => {
    const h = { ubicaciones: [], estados: [] };
    vi.mocked(historiaDeEquipo).mockResolvedValue(h);
    const res = await historia(get("/historia?instrument_id=3"));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual(h);
    expect(historiaDeEquipo).toHaveBeenCalledWith(3);
  });

  it("500 genérico si la base falla", async () => {
    vi.mocked(historiaDeEquipo).mockRejectedValue(new Error("se cayó"));
    expect((await historia(get("/historia?instrument_id=3"))).status).toBe(500);
  });
});

describe.each(ESCRITURAS)("permiso para %s", (_, llamar) => {
  it("401 sin sesión", async () => {
    vi.mocked(getSession).mockResolvedValue(null);
    expect((await llamar()).status).toBe(401);
  });

  it("403 si la base portal dice que no puede escribir", async () => {
    vi.mocked(puedeRevisar).mockResolvedValue(false);
    const res = await llamar();
    expect(res.status).toBe(403);
    expect((await cuerpo(res)).error).toContain("editor o un administrador");
  });

  it("500 si no se puede verificar el usuario: nunca deja pasar", async () => {
    vi.mocked(puedeRevisar).mockRejectedValue(new Error("portal caída"));
    expect((await llamar()).status).toBe(500);
    expect(darDeAlta).not.toHaveBeenCalled();
    expect(registrarMovimiento).not.toHaveBeenCalled();
    expect(anularMovimiento).not.toHaveBeenCalled();
  });
});

describe("POST /api/inventario/instrumentos", () => {
  it("201 con el id; quién registra lo pone la sesión", async () => {
    vi.mocked(darDeAlta).mockResolvedValue(17);
    const res = await alta(post("/instrumentos", ALTA));
    expect(res.status).toBe(201);
    expect(await res.json()).toEqual({ instrument_id: 17 });
    expect(darDeAlta).toHaveBeenCalledWith(
      expect.objectContaining({ marca: "THERMO", serie: "CM1" }),
      "ana@example.com",
    );
  });

  it("400 con un cuerpo inválido o que no es JSON, sin tocar la base", async () => {
    expect(
      (await alta(post("/instrumentos", { ...ALTA, serie: "" }))).status,
    ).toBe(400);
    expect((await alta(post("/instrumentos", "{"))).status).toBe(400);
    expect(darDeAlta).not.toHaveBeenCalled();
  });

  it("400 con el mensaje de la base cuando la rechaza", async () => {
    vi.mocked(darDeAlta).mockRejectedValue(
      pgError("23505", "el aparato THERMO 42i CM1 ya existe"),
    );
    const res = await alta(post("/instrumentos", ALTA));
    expect(res.status).toBe(400);
    expect((await cuerpo(res)).error).toBe(
      "El aparato THERMO 42i CM1 ya existe",
    );
  });

  it("500 genérico con cualquier otro error", async () => {
    vi.mocked(darDeAlta).mockRejectedValue(new Error("se cayó"));
    expect((await alta(post("/instrumentos", ALTA))).status).toBe(500);
  });
});

describe("POST /api/inventario/movimientos", () => {
  it("201 con el id del movimiento", async () => {
    vi.mocked(registrarMovimiento).mockResolvedValue(42);
    const res = await movimiento(post("/movimientos", INSTALAR));
    expect(res.status).toBe(201);
    expect(await res.json()).toEqual({ movimiento_id: 42 });
    expect(registrarMovimiento).toHaveBeenCalledWith(
      expect.objectContaining({ tipo: "instalacion", instrument_id: 3 }),
      "ana@example.com",
    );
  });

  it("400 con un cuerpo inválido o que no es JSON", async () => {
    const { destino: _, ...sinDestino } = INSTALAR;
    expect((await movimiento(post("/movimientos", sinDestino))).status).toBe(
      400,
    );
    expect((await movimiento(post("/movimientos", "{"))).status).toBe(400);
    expect(registrarMovimiento).not.toHaveBeenCalled();
  });

  it("400 con el mensaje de la base, con el botón en vez de la función", async () => {
    vi.mocked(registrarMovimiento).mockRejectedValue(
      pgError(
        "22023",
        "el aparato 3 ya esta instalado en cifa: para cambiarlo de cabina, inventario.mudar",
      ),
    );
    const res = await movimiento(post("/movimientos", INSTALAR));
    expect(res.status).toBe(400);
    expect((await cuerpo(res)).error).toBe(
      "El aparato 3 ya esta instalado en cifa: para cambiarlo de cabina, «Mudar»",
    );
  });

  it("500 genérico con cualquier otro error", async () => {
    vi.mocked(registrarMovimiento).mockRejectedValue(new Error("se cayó"));
    expect((await movimiento(post("/movimientos", INSTALAR))).status).toBe(500);
  });
});

describe("POST /api/inventario/movimientos/:id/anular", () => {
  const anularA = (id: string, c: unknown = { motivo: MOTIVO }) =>
    anular(post(`/movimientos/${id}/anular`, c), ctx(id));

  it("201 con el id de la anulación", async () => {
    vi.mocked(anularMovimiento).mockResolvedValue(43);
    const res = await anularA("7");
    expect(res.status).toBe(201);
    expect(await res.json()).toEqual({ movimiento_id: 43 });
    expect(anularMovimiento).toHaveBeenCalledWith(7, MOTIVO, "ana@example.com");
  });

  it("404 con un id que no es un número", async () => {
    expect((await anularA("abc")).status).toBe(404);
    expect(anularMovimiento).not.toHaveBeenCalled();
  });

  it("400 sin motivo o con un cuerpo que no es JSON", async () => {
    expect((await anularA("7", { motivo: "corto" })).status).toBe(400);
    expect((await anularA("7", "{")).status).toBe(400);
    expect(anularMovimiento).not.toHaveBeenCalled();
  });

  it("400 con el mensaje de la base cuando no es el último movimiento", async () => {
    vi.mocked(anularMovimiento).mockRejectedValue(
      pgError("22023", "solo se anula el ultimo movimiento del aparato 3"),
    );
    const res = await anularA("7");
    expect(res.status).toBe(400);
    expect((await cuerpo(res)).error).toBe(
      "Solo se anula el ultimo movimiento del aparato 3",
    );
  });

  it("500 genérico con cualquier otro error", async () => {
    vi.mocked(anularMovimiento).mockRejectedValue(new Error("se cayó"));
    expect((await anularA("7")).status).toBe(500);
  });
});
