// @vitest-environment node
//
// Las rutas del mantenimiento (data V34): quién entra (sesión para leer,
// EDITOR o ADMIN vigente para escribir), qué se rechaza con 400 antes de tocar
// la base, y qué se le cuenta al cliente cuando la base dice que no. Mismo
// patrón que inventario.test.ts.
import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/auth-session", () => ({ getSession: vi.fn() }));
vi.mock("@/lib/mantenimiento/repository", () => ({
  listarMantenimientos: vi.fn(),
  leerMantenimiento: vi.fn(),
  registrarMantenimiento: vi.fn(),
  cerrarMantenimiento: vi.fn(),
  registrarRepuestos: vi.fn(),
  conMotivo: vi.fn(),
  adjuntarDocumento: vi.fn(),
}));
vi.mock("@/lib/revision/service", async (original) => ({
  ...(await original<typeof import("@/lib/revision/service")>()),
  puedeRevisar: vi.fn(),
}));

import { POST as anular } from "@/app/api/mantenimiento/[id]/anular/route";
import { POST as cerrar } from "@/app/api/mantenimiento/[id]/cerrar/route";
import { POST as documentos } from "@/app/api/mantenimiento/[id]/documentos/route";
import { POST as reabrir } from "@/app/api/mantenimiento/[id]/reabrir/route";
import { POST as repuestos } from "@/app/api/mantenimiento/[id]/repuestos/route";
import { GET as uno } from "@/app/api/mantenimiento/[id]/route";
import { GET as lista, POST as registrar } from "@/app/api/mantenimiento/route";
import { getSession } from "@/lib/auth-session";
import type { MantenimientoConAsientos } from "@/lib/mantenimiento/models";
import {
  adjuntarDocumento,
  cerrarMantenimiento,
  conMotivo,
  leerMantenimiento,
  listarMantenimientos,
  registrarMantenimiento,
  registrarRepuestos,
} from "@/lib/mantenimiento/repository";
import { puedeRevisar } from "@/lib/revision/service";

const SESION = {
  userId: "1",
  userName: "Ana",
  email: "ana@example.com",
  role: "EDITOR",
};
const INSTANTE = "2026-12-01T10:00:00-03:00";
const PREVENTIVO = {
  tipo: "preventivo",
  instrument_id: 3,
  inicio: INSTANTE,
  fin: "2026-12-01T12:00:00-03:00",
  descripcion: "Cambio de filtro de partículas y prueba de fugas",
  repuestos: [
    { repuesto_id: 2, cantidad: 1, accion: "consumo", sitio: "centenario" },
  ],
};
const CIERRE = {
  fin: INSTANTE,
  trabajo: "Se cambió la lámpara",
  repuestos: [
    { repuesto_id: 2, cantidad: 1, accion: "consumo", sitio: "service" },
    { repuesto_id: 2, cantidad: 1, accion: "devolver", sitio: "cifa" },
  ],
};
const MOTIVO = { motivo: "Se registró dos veces por error" };

const URL_BASE = "http://localhost/api/mantenimiento";
const get = (ruta: string) => new NextRequest(`${URL_BASE}${ruta}`);
const post = (ruta: string, cuerpo: unknown) =>
  new NextRequest(`${URL_BASE}${ruta}`, {
    method: "POST",
    body: typeof cuerpo === "string" ? cuerpo : JSON.stringify(cuerpo),
  });
const PDF = "%PDF-1.4\n%fin\n";
const conPdf = (ruta: string, contenido?: string) => {
  const form = new FormData();
  if (contenido !== undefined) {
    form.set(
      "pdf",
      new File([contenido], "informe.pdf", { type: "application/pdf" }),
    );
  }
  return new NextRequest(`${URL_BASE}${ruta}`, { method: "POST", body: form });
};
const ctx = (id: string) => ({ params: Promise.resolve({ id }) });
const pgError = (code: string, message: string) =>
  Object.assign(new Error(message), { code });
const cuerpo = async (r: Response) => (await r.json()) as { error?: string };

const ESCRITURAS = [
  ["registrar", () => registrar(post("", PREVENTIVO))],
  ["cerrar", () => cerrar(post("/7/cerrar", CIERRE), ctx("7"))],
  [
    "cargar repuestos",
    () =>
      repuestos(
        post("/7/repuestos", {
          instante: INSTANTE,
          repuestos: PREVENTIVO.repuestos,
        }),
        ctx("7"),
      ),
  ],
  ["reabrir", () => reabrir(post("/7/reabrir", MOTIVO), ctx("7"))],
  ["anular", () => anular(post("/7/anular", MOTIVO), ctx("7"))],
  ["adjuntar un PDF", () => documentos(conPdf("/7/documentos", PDF), ctx("7"))],
] as const;

/** Las que reciben el id en la ruta, con un id que no es un número. */
const CON_ID_INVALIDO = [
  ["cerrar", () => cerrar(post("/x/cerrar", CIERRE), ctx("x"))],
  ["cargar repuestos", () => repuestos(post("/x/repuestos", {}), ctx("x"))],
  ["reabrir", () => reabrir(post("/x/reabrir", MOTIVO), ctx("x"))],
  ["anular", () => anular(post("/x/anular", MOTIVO), ctx("x"))],
  ["adjuntar un PDF", () => documentos(conPdf("/x/documentos", PDF), ctx("x"))],
] as const;

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(getSession).mockResolvedValue(SESION);
  vi.mocked(puedeRevisar).mockResolvedValue(true);
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("lectura", () => {
  it("401 sin sesión, sin tocar la base", async () => {
    vi.mocked(getSession).mockResolvedValue(null);
    expect((await lista(get(""))).status).toBe(401);
    expect((await uno(get("/7"), ctx("7"))).status).toBe(401);
    expect(listarMantenimientos).not.toHaveBeenCalled();
    expect(leerMantenimiento).not.toHaveBeenCalled();
  });

  it("la lista de un equipo, para un VIEWER", async () => {
    vi.mocked(getSession).mockResolvedValue({ ...SESION, role: "VIEWER" });
    vi.mocked(listarMantenimientos).mockResolvedValue([]);
    const res = await lista(get("?instrument_id=3"));
    expect(res.status).toBe(200);
    expect(listarMantenimientos).toHaveBeenCalledWith({ instrument_id: 3 });
  });

  it("404 si no existe o el id no es un número", async () => {
    vi.mocked(leerMantenimiento).mockResolvedValue(null);
    expect((await uno(get("/7"), ctx("7"))).status).toBe(404);
    expect((await uno(get("/x"), ctx("x"))).status).toBe(404);
    expect(leerMantenimiento).toHaveBeenCalledTimes(1);
  });

  it("uno, con sus asientos", async () => {
    vi.mocked(leerMantenimiento).mockResolvedValue({
      mantenimiento_id: 7,
      asientos: [],
    } as unknown as MantenimientoConAsientos);
    const res = await uno(get("/7"), ctx("7"));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ mantenimiento_id: 7, asientos: [] });
    expect(leerMantenimiento).toHaveBeenCalledWith(7);
  });

  it("400 si el equipo de la lista no es un número", async () => {
    const res = await lista(get("?instrument_id=x"));
    expect(res.status).toBe(400);
    expect(listarMantenimientos).not.toHaveBeenCalled();
  });

  it("500 genérico si falla la base", async () => {
    vi.mocked(leerMantenimiento).mockRejectedValue(new Error("se cayó"));
    const res = await uno(get("/7"), ctx("7"));
    expect(res.status).toBe(500);
    expect((await cuerpo(res)).error).not.toContain("se cayó");
  });
});

it.each(CON_ID_INVALIDO)(
  "404 al %s con un id que no es un número, sin tocar la base",
  async (_nombre, llamar) => {
    expect((await llamar()).status).toBe(404);
    expect(cerrarMantenimiento).not.toHaveBeenCalled();
    expect(registrarRepuestos).not.toHaveBeenCalled();
    expect(conMotivo).not.toHaveBeenCalled();
    expect(adjuntarDocumento).not.toHaveBeenCalled();
  },
);

describe.each(ESCRITURAS)("permisos al %s", (_nombre, llamar) => {
  it("401 sin sesión", async () => {
    vi.mocked(getSession).mockResolvedValue(null);
    expect((await llamar()).status).toBe(401);
  });

  it("403 si el rol vigente no escribe", async () => {
    vi.mocked(puedeRevisar).mockResolvedValue(false);
    expect((await llamar()).status).toBe(403);
  });
});

describe("POST /api/mantenimiento", () => {
  it("201 con el id, y el usuario es el email de la sesión", async () => {
    vi.mocked(registrarMantenimiento).mockResolvedValue(12);
    const res = await registrar(post("", PREVENTIVO));
    expect(res.status).toBe(201);
    expect(await res.json()).toEqual({ mantenimiento_id: 12 });
    expect(registrarMantenimiento).toHaveBeenCalledWith(
      expect.objectContaining({ tipo: "preventivo", instrument_id: 3 }),
      "ana@example.com",
    );
  });

  it("400 sin tocar la base: de un equipo y de un sitio a la vez", async () => {
    const res = await registrar(post("", { ...PREVENTIVO, sitio: "cifa" }));
    expect(res.status).toBe(400);
    expect(registrarMantenimiento).not.toHaveBeenCalled();
  });

  it("400 sin tocar la base: una descripción demasiado corta", async () => {
    const res = await registrar(post("", { ...PREVENTIVO, descripcion: "x" }));
    expect(res.status).toBe(400);
    expect(registrarMantenimiento).not.toHaveBeenCalled();
  });

  it("400 sin tocar la base: al registrarlo un repuesto no se devuelve", async () => {
    const res = await registrar(
      post("", {
        ...PREVENTIVO,
        repuestos: [{ ...PREVENTIVO.repuestos[0], accion: "devolver" }],
      }),
    );
    expect(res.status).toBe(400);
    expect(registrarMantenimiento).not.toHaveBeenCalled();
  });

  it("400 con el mensaje de la base", async () => {
    vi.mocked(registrarMantenimiento).mockRejectedValue(
      pgError("22023", "no hay stock del repuesto en Centenario"),
    );
    const res = await registrar(post("", PREVENTIVO));
    expect(res.status).toBe(400);
    expect((await cuerpo(res)).error).toBe(
      "No hay stock del repuesto en Centenario",
    );
  });

  it("500 genérico con cualquier otro error", async () => {
    vi.mocked(registrarMantenimiento).mockRejectedValue(new Error("se cayó"));
    const res = await registrar(post("", PREVENTIVO));
    expect(res.status).toBe(500);
    expect((await cuerpo(res)).error).not.toContain("se cayó");
  });
});

describe("cerrar, reabrir y anular", () => {
  it("cerrar pasa el id de la ruta, el pedido y el usuario", async () => {
    vi.mocked(cerrarMantenimiento).mockResolvedValue(30);
    const res = await cerrar(post("/7/cerrar", CIERRE), ctx("7"));
    expect(res.status).toBe(201);
    expect(cerrarMantenimiento).toHaveBeenCalledWith(
      7,
      expect.objectContaining({ trabajo: "Se cambió la lámpara" }),
      "ana@example.com",
    );
  });

  it("al cerrar un repuesto no se lleva", async () => {
    const res = await cerrar(
      post("/7/cerrar", {
        ...CIERRE,
        repuestos: [{ ...CIERRE.repuestos[0], accion: "llevar" }],
      }),
      ctx("7"),
    );
    expect(res.status).toBe(400);
    expect(cerrarMantenimiento).not.toHaveBeenCalled();
  });

  it("cargar repuestos pide al menos uno", async () => {
    const res = await repuestos(
      post("/7/repuestos", { instante: INSTANTE, repuestos: [] }),
      ctx("7"),
    );
    expect(res.status).toBe(400);
    expect(registrarRepuestos).not.toHaveBeenCalled();
  });

  it("reabrir y anular llevan su motivo", async () => {
    vi.mocked(conMotivo).mockResolvedValue(31);
    expect((await reabrir(post("/7/reabrir", MOTIVO), ctx("7"))).status).toBe(
      201,
    );
    expect(conMotivo).toHaveBeenCalledWith(
      "reabrir",
      7,
      MOTIVO.motivo,
      "ana@example.com",
    );
    expect((await anular(post("/7/anular", MOTIVO), ctx("7"))).status).toBe(
      201,
    );
    expect(conMotivo).toHaveBeenLastCalledWith(
      "anular",
      7,
      MOTIVO.motivo,
      "ana@example.com",
    );
  });

  it("anular sin motivo es un 400", async () => {
    const res = await anular(post("/7/anular", { motivo: "" }), ctx("7"));
    expect(res.status).toBe(400);
    expect(conMotivo).not.toHaveBeenCalled();
  });
});

describe("repuestos y documentos", () => {
  it("cargar repuestos pasa el id de la ruta, el pedido y el usuario", async () => {
    const pedido = { instante: INSTANTE, repuestos: PREVENTIVO.repuestos };
    const res = await repuestos(post("/7/repuestos", pedido), ctx("7"));
    expect(res.status).toBe(201);
    expect(await res.json()).toEqual({ ok: true });
    expect(registrarRepuestos).toHaveBeenCalledWith(
      7,
      expect.objectContaining({
        repuestos: [expect.objectContaining({ repuesto_id: 2, cantidad: 1 })],
      }),
      "ana@example.com",
    );
  });

  it("adjuntar un PDF guarda su nombre y su contenido", async () => {
    vi.mocked(adjuntarDocumento).mockResolvedValue(40);
    const res = await documentos(conPdf("/7/documentos", PDF), ctx("7"));
    expect(res.status).toBe(201);
    expect(await res.json()).toEqual({ documento_id: 40 });
    const [id, pdf, usuario] = vi.mocked(adjuntarDocumento).mock.calls[0];
    expect([id, pdf.nombre, usuario]).toEqual([
      7,
      "informe.pdf",
      "ana@example.com",
    ]);
    expect(Buffer.from(pdf.contenido).toString()).toBe(PDF);
  });

  it.each([
    ["sin archivo", undefined],
    ["con un archivo que no es un PDF", "hola"],
  ])("adjuntar %s es un 400", async (_caso, contenido) => {
    const res = await documentos(conPdf("/7/documentos", contenido), ctx("7"));
    expect(res.status).toBe(400);
    expect(adjuntarDocumento).not.toHaveBeenCalled();
  });
});
