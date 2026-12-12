// @vitest-environment node
//
// Las rutas de los repuestos: quién entra (sesión para leer, EDITOR o ADMIN
// vigente para escribir), qué se rechaza con 400 antes de tocar la base, y qué
// se le cuenta al cliente cuando la base dice que no. Mismo patrón que
// cilindros.test.ts.
import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/auth-session", () => ({ getSession: vi.fn() }));
vi.mock("@/lib/inventario/repuestos/repository", () => ({
  listarRepuestos: vi.fn(),
  altaRepuesto: vi.fn(),
  editarRepuesto: vi.fn(),
  listarMovimientosStock: vi.fn(),
  registrarMovimientoStock: vi.fn(),
  anularMovimientoStock: vi.fn(),
}));
vi.mock("@/lib/revision/service", async (original) => ({
  ...(await original<typeof import("@/lib/revision/service")>()),
  puedeRevisar: vi.fn(),
}));

import { PUT as editar } from "@/app/api/inventario/repuestos/[id]/route";
import { POST as anular } from "@/app/api/inventario/repuestos/movimientos/[id]/anular/route";
import {
  POST as movimiento,
  GET as movimientos,
} from "@/app/api/inventario/repuestos/movimientos/route";
import {
  POST as alta,
  GET as repuestos,
} from "@/app/api/inventario/repuestos/route";
import { getSession } from "@/lib/auth-session";
import {
  altaRepuesto,
  anularMovimientoStock,
  editarRepuesto,
  listarMovimientosStock,
  listarRepuestos,
  registrarMovimientoStock,
} from "@/lib/inventario/repuestos/repository";
import { puedeRevisar } from "@/lib/revision/service";

const SESION = {
  userId: "1",
  userName: "Ana",
  email: "ana@example.com",
  role: "EDITOR",
};
const INSTANTE = "2026-12-01T10:00:00-03:00";
const MOTIVO = "Compra de prueba, remito 123";
const REPUESTO = {
  marca: "Met One",
  numero_parte: "460130",
  descripcion: "Cinta de filtro del BAM 1020",
  unidad: "rollo",
  model_ids: [7],
};
const INGRESO = {
  tipo: "ingreso",
  repuesto_id: 4,
  sitio: "catalinas",
  cantidad: 3,
  proveedor_id: null,
  instante: INSTANTE,
  motivo: MOTIVO,
};

const URL_BASE = "http://localhost/api/inventario";
const get = (ruta: string) => new NextRequest(`${URL_BASE}${ruta}`);
const json = (ruta: string, cuerpo: unknown, method = "POST") =>
  new NextRequest(`${URL_BASE}${ruta}`, {
    method,
    body: typeof cuerpo === "string" ? cuerpo : JSON.stringify(cuerpo),
  });
const ctx = (id: string) => ({ params: Promise.resolve({ id }) });
const pgError = (code: string, message: string) =>
  Object.assign(new Error(message), { code });
const cuerpo = async (r: Response) => (await r.json()) as { error?: string };

const ESCRITURAS = [
  ["el alta", () => alta(json("/repuestos", REPUESTO))],
  ["la edición", () => editar(json("/repuestos/4", REPUESTO, "PUT"), ctx("4"))],
  ["un movimiento", () => movimiento(json("/repuestos/movimientos", INGRESO))],
  [
    "una anulación",
    () =>
      anular(
        json("/repuestos/movimientos/7/anular", { motivo: MOTIVO }),
        ctx("7"),
      ),
  ],
] as const;

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(getSession).mockResolvedValue(SESION);
  vi.mocked(puedeRevisar).mockResolvedValue(true);
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("lecturas", () => {
  it("401 sin sesión, sin tocar la base", async () => {
    vi.mocked(getSession).mockResolvedValue(null);
    expect((await repuestos()).status).toBe(401);
    expect(
      (await movimientos(get("/repuestos/movimientos?repuesto_id=4"))).status,
    ).toBe(401);
    expect(listarRepuestos).not.toHaveBeenCalled();
    expect(listarMovimientosStock).not.toHaveBeenCalled();
  });

  it("200 para un VIEWER", async () => {
    vi.mocked(getSession).mockResolvedValue({ ...SESION, role: "VIEWER" });
    vi.mocked(listarRepuestos).mockResolvedValue([]);
    const res = await repuestos();
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual([]);
  });

  it("el libro pide un repuesto: sin él, 400", async () => {
    const sin = await movimientos(get("/repuestos/movimientos"));
    expect(sin.status).toBe(400);
    expect((await cuerpo(sin)).error).toBe("Falta el repuesto (repuesto_id)");
    expect(listarMovimientosStock).not.toHaveBeenCalled();
    vi.mocked(listarMovimientosStock).mockResolvedValue([]);
    const res = await movimientos(get("/repuestos/movimientos?repuesto_id=4"));
    expect(res.status).toBe(200);
    expect(listarMovimientosStock).toHaveBeenCalledWith(4);
  });

  it("500 genérico si la base falla", async () => {
    vi.mocked(listarRepuestos).mockRejectedValue(new Error("se cayó"));
    const res = await repuestos();
    expect(res.status).toBe(500);
    expect((await cuerpo(res)).error).not.toContain("se cayó");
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
    for (const f of [
      altaRepuesto,
      editarRepuesto,
      registrarMovimientoStock,
      anularMovimientoStock,
    ]) {
      expect(f).not.toHaveBeenCalled();
    }
  });
});

describe("catálogo", () => {
  it("alta: 201 con el id; quién registra lo pone la sesión", async () => {
    vi.mocked(altaRepuesto).mockResolvedValue(6);
    const res = await alta(json("/repuestos", REPUESTO));
    expect(res.status).toBe(201);
    expect(await res.json()).toEqual({ repuesto_id: 6 });
    expect(altaRepuesto).toHaveBeenCalledWith(
      expect.objectContaining({ marca: "Met One", model_ids: [7] }),
      "ana@example.com",
    );
  });

  it("edición: 200; 404 con un id que no es número", async () => {
    const res = await editar(json("/repuestos/4", REPUESTO, "PUT"), ctx("4"));
    expect(res.status).toBe(200);
    expect(editarRepuesto).toHaveBeenCalledWith(
      4,
      expect.objectContaining({ numero_parte: "460130" }),
      "ana@example.com",
    );
    expect(
      (await editar(json("/repuestos/x", REPUESTO, "PUT"), ctx("x"))).status,
    ).toBe(404);
  });

  it("400 con datos inválidos o un JSON roto, sin tocar la base", async () => {
    const r = await alta(json("/repuestos", { ...REPUESTO, marca: "" }));
    expect(r.status).toBe(400);
    expect((await cuerpo(r)).error).toBe("Falta la marca");
    const roto = await alta(json("/repuestos", "{"));
    expect((await cuerpo(roto)).error).toBe("Pedido inválido");
    expect(altaRepuesto).not.toHaveBeenCalled();
  });

  it("400 con el mensaje de la base cuando la rechaza", async () => {
    vi.mocked(altaRepuesto).mockRejectedValue(
      pgError("23505", "ya hay un repuesto Met One 460130 en el catalogo"),
    );
    const res = await alta(json("/repuestos", REPUESTO));
    expect(res.status).toBe(400);
    expect((await cuerpo(res)).error).toBe(
      "Ya hay un repuesto Met One 460130 en el catalogo",
    );
  });
});

describe("movimientos y anulaciones", () => {
  it("201 con el id del movimiento", async () => {
    vi.mocked(registrarMovimientoStock).mockResolvedValue(42);
    const res = await movimiento(json("/repuestos/movimientos", INGRESO));
    expect(res.status).toBe(201);
    expect(await res.json()).toEqual({ movimiento_id: 42 });
    expect(registrarMovimientoStock).toHaveBeenCalledWith(
      expect.objectContaining({ tipo: "ingreso", repuesto_id: 4, cantidad: 3 }),
      "ana@example.com",
    );
  });

  it("400 con un consumo o un traslado al mismo sitio", async () => {
    for (const pedido of [
      { ...INGRESO, tipo: "consumo" },
      {
        tipo: "traslado",
        repuesto_id: 4,
        origen: "cifa",
        destino: "cifa",
        cantidad: 1,
        instante: INSTANTE,
        motivo: MOTIVO,
      },
    ]) {
      expect(
        (await movimiento(json("/repuestos/movimientos", pedido))).status,
      ).toBe(400);
    }
    expect(registrarMovimientoStock).not.toHaveBeenCalled();
  });

  it("anular: 400 con el mensaje de la base si el saldo quedaría negativo", async () => {
    vi.mocked(anularMovimientoStock).mockRejectedValue(
      pgError(
        "22023",
        "el stock de Met One 460130 en La Boca quedaria en -2 el 2026-12-12 17:26:00-03: no alcanza",
      ),
    );
    const res = await anular(
      json("/repuestos/movimientos/7/anular", { motivo: MOTIVO }),
      ctx("7"),
    );
    expect(res.status).toBe(400);
    expect((await cuerpo(res)).error).toMatch(/^El stock de Met One 460130/);
    expect(anularMovimientoStock).toHaveBeenCalledWith(
      7,
      MOTIVO,
      "ana@example.com",
    );
    expect(
      (
        await anular(
          json("/repuestos/movimientos/x/anular", { motivo: MOTIVO }),
          ctx("x"),
        )
      ).status,
    ).toBe(404);
  });
});
