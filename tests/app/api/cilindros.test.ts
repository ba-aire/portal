// @vitest-environment node
//
// Las rutas de los cilindros, los documentos y los proveedores: quién entra
// (sesión para leer, EDITOR o ADMIN vigente para escribir), qué se rechaza
// con 400 antes de tocar la base, el formulario con el PDF, y qué se le cuenta
// al cliente cuando la base dice que no. Mismo patrón que inventario.test.ts.
import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/auth-session", () => ({ getSession: vi.fn() }));
vi.mock("@/lib/inventario/cilindros/repository", () => ({
  listarCilindros: vi.fn(),
  altaCilindro: vi.fn(),
  listarMovimientosCilindro: vi.fn(),
  registrarMovimientoCilindro: vi.fn(),
  anularMovimientoCilindro: vi.fn(),
  adjuntarCertificado: vi.fn(),
  editarCilindro: vi.fn(),
  leerDocumento: vi.fn(),
}));
vi.mock("@/lib/inventario/proveedores/repository", () => ({
  listarProveedores: vi.fn(),
  altaProveedor: vi.fn(),
  editarProveedor: vi.fn(),
}));
vi.mock("@/lib/revision/service", async (original) => ({
  ...(await original<typeof import("@/lib/revision/service")>()),
  puedeRevisar: vi.fn(),
}));

import { POST as certificado } from "@/app/api/inventario/cilindros/[id]/certificado/route";
import { PUT as editar } from "@/app/api/inventario/cilindros/[id]/route";
import { POST as anular } from "@/app/api/inventario/cilindros/movimientos/[id]/anular/route";
import {
  POST as movimiento,
  GET as movimientos,
} from "@/app/api/inventario/cilindros/movimientos/route";
import {
  POST as alta,
  GET as cilindros,
} from "@/app/api/inventario/cilindros/route";
import { GET as documento } from "@/app/api/inventario/documentos/[id]/route";
import { PUT as editarProv } from "@/app/api/inventario/proveedores/[id]/route";
import {
  POST as altaProv,
  GET as proveedores,
} from "@/app/api/inventario/proveedores/route";
import { getSession } from "@/lib/auth-session";
import {
  adjuntarCertificado,
  altaCilindro,
  anularMovimientoCilindro,
  editarCilindro,
  leerDocumento,
  listarCilindros,
  listarMovimientosCilindro,
  registrarMovimientoCilindro,
} from "@/lib/inventario/cilindros/repository";
import {
  altaProveedor,
  editarProveedor,
} from "@/lib/inventario/proveedores/repository";
import { puedeRevisar } from "@/lib/revision/service";

const SESION = {
  userId: "1",
  userName: "Ana",
  email: "ana@example.com",
  role: "EDITOR",
};
const INSTANTE = "2026-12-01T10:00:00-03:00";
const MOTIVO = "Llega del proveedor con su certificado";
const ALTA = {
  numero_cilindro: "CC-123",
  gas: "co",
  concentracion: 40.1,
  unidad: "ppm",
  incertidumbre: 1,
  certificado: "CERT-9",
  certificado_el: "2026-11-01",
  vence_el: "2028-11-01",
  proveedor_id: null,
  valvula_cga: "350",
  sitio: "catalinas",
  instante: INSTANTE,
  motivo: MOTIVO,
};
const { gas: _g, sitio: _s, instante: _i, ...EDICION } = ALTA;
const CONEXION = {
  tipo: "conexion",
  cilindro_id: 2,
  instante: INSTANTE,
  motivo: MOTIVO,
};
const PROVEEDOR = {
  nombre: "Gases S.A.",
  provee_cilindros: true,
  provee_repuestos: false,
};
const PDF = "%PDF-1.4\nun certificado";

const URL_BASE = "http://localhost/api/inventario";
const get = (ruta: string) => new NextRequest(`${URL_BASE}${ruta}`);
const json = (ruta: string, cuerpo: unknown, method = "POST") =>
  new NextRequest(`${URL_BASE}${ruta}`, {
    method,
    body: typeof cuerpo === "string" ? cuerpo : JSON.stringify(cuerpo),
  });
const formulario = (
  ruta: string,
  datos: unknown,
  pdf?: { contenido: string; nombre: string },
) => {
  const form = new FormData();
  form.set("datos", JSON.stringify(datos));
  if (pdf) {
    form.set(
      "pdf",
      new File([pdf.contenido], pdf.nombre, { type: "application/pdf" }),
    );
  }
  return new NextRequest(`${URL_BASE}${ruta}`, { method: "POST", body: form });
};
const ctx = (id: string) => ({ params: Promise.resolve({ id }) });
const pgError = (code: string, message: string) =>
  Object.assign(new Error(message), { code });
const cuerpo = async (r: Response) => (await r.json()) as { error?: string };

const ESCRITURAS = [
  ["el alta", () => alta(formulario("/cilindros", ALTA))],
  ["un movimiento", () => movimiento(json("/cilindros/movimientos", CONEXION))],
  [
    "la edición de los datos",
    () => editar(json("/cilindros/2", EDICION, "PUT"), ctx("2")),
  ],
  [
    "una anulación",
    () =>
      anular(
        json("/cilindros/movimientos/7/anular", { motivo: MOTIVO }),
        ctx("7"),
      ),
  ],
  [
    "el certificado",
    () =>
      certificado(
        formulario(
          "/cilindros/2/certificado",
          { motivo: MOTIVO },
          { contenido: PDF, nombre: "c.pdf" },
        ),
        ctx("2"),
      ),
  ],
  ["el alta de un proveedor", () => altaProv(json("/proveedores", PROVEEDOR))],
  [
    "la edición de un proveedor",
    () => editarProv(json("/proveedores/4", PROVEEDOR, "PUT"), ctx("4")),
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
    expect((await cilindros()).status).toBe(401);
    expect((await proveedores()).status).toBe(401);
    expect(
      (await movimientos(get("/cilindros/movimientos?cilindro_id=2"))).status,
    ).toBe(401);
    expect((await documento(get("/documentos/1"), ctx("1"))).status).toBe(401);
    expect(listarCilindros).not.toHaveBeenCalled();
    expect(leerDocumento).not.toHaveBeenCalled();
  });

  it("200 para un VIEWER", async () => {
    vi.mocked(getSession).mockResolvedValue({ ...SESION, role: "VIEWER" });
    vi.mocked(listarCilindros).mockResolvedValue([]);
    const res = await cilindros();
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual([]);
  });

  it("el log pide un cilindro: sin él, 400", async () => {
    expect((await movimientos(get("/cilindros/movimientos"))).status).toBe(400);
    expect(listarMovimientosCilindro).not.toHaveBeenCalled();
    vi.mocked(listarMovimientosCilindro).mockResolvedValue([]);
    const res = await movimientos(get("/cilindros/movimientos?cilindro_id=2"));
    expect(res.status).toBe(200);
    expect(listarMovimientosCilindro).toHaveBeenCalledWith(2);
  });

  it("500 genérico si la base falla", async () => {
    vi.mocked(listarCilindros).mockRejectedValue(new Error("se cayó"));
    const res = await cilindros();
    expect(res.status).toBe(500);
    expect((await cuerpo(res)).error).not.toContain("se cayó");
  });
});

describe("GET /api/inventario/documentos/:id", () => {
  it("el PDF, inline y con su nombre", async () => {
    vi.mocked(leerDocumento).mockResolvedValue({
      nombre: "certificado ñandú.pdf",
      contenido: Buffer.from(PDF),
    });
    const res = await documento(get("/documentos/5"), ctx("5"));
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toBe("application/pdf");
    expect(res.headers.get("content-disposition")).toBe(
      "inline; filename*=UTF-8''certificado%20%C3%B1and%C3%BA.pdf",
    );
    // Lo subió un usuario: se abre aislado, sin scripts ni la sesión (BAIRE-166).
    expect(res.headers.get("content-security-policy")).toBe(
      "default-src 'none'; sandbox",
    );
    expect(res.headers.get("cross-origin-resource-policy")).toBe("same-origin");
    expect(Buffer.from(await res.arrayBuffer()).toString()).toBe(PDF);
    expect(leerDocumento).toHaveBeenCalledWith(5);
  });

  it("404 si no existe o el id no es un número", async () => {
    vi.mocked(leerDocumento).mockResolvedValue(null);
    expect((await documento(get("/documentos/5"), ctx("5"))).status).toBe(404);
    expect((await documento(get("/documentos/x"), ctx("x"))).status).toBe(404);
  });

  it("500 genérico si la base falla", async () => {
    vi.mocked(leerDocumento).mockRejectedValue(new Error("se cayó"));
    const res = await documento(get("/documentos/5"), ctx("5"));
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
      altaCilindro,
      registrarMovimientoCilindro,
      anularMovimientoCilindro,
      adjuntarCertificado,
      altaProveedor,
      editarProveedor,
    ]) {
      expect(f).not.toHaveBeenCalled();
    }
  });
});

describe("POST /api/inventario/cilindros", () => {
  it("201 con el id; quién registra lo pone la sesión", async () => {
    vi.mocked(altaCilindro).mockResolvedValue(8);
    const res = await alta(formulario("/cilindros", ALTA));
    expect(res.status).toBe(201);
    expect(await res.json()).toEqual({ cilindro_id: 8 });
    expect(altaCilindro).toHaveBeenCalledWith(
      expect.objectContaining({ numero_cilindro: "CC-123", pdf: null }),
      "ana@example.com",
    );
  });

  it("con el PDF del certificado en el formulario", async () => {
    vi.mocked(altaCilindro).mockResolvedValue(8);
    const res = await alta(
      formulario("/cilindros", ALTA, { contenido: PDF, nombre: "cert.pdf" }),
    );
    expect(res.status).toBe(201);
    const pedido = vi.mocked(altaCilindro).mock.calls[0][0];
    expect(pedido.pdf?.nombre).toBe("cert.pdf");
    expect(Buffer.from(pedido.pdf?.contenido ?? []).toString()).toBe(PDF);
  });

  it("400 si el archivo no es un PDF, sin tocar la base", async () => {
    const res = await alta(
      formulario("/cilindros", ALTA, { contenido: "hola", nombre: "x.pdf" }),
    );
    expect(res.status).toBe(400);
    expect((await cuerpo(res)).error).toBe("El archivo no es un PDF");
    expect(altaCilindro).not.toHaveBeenCalled();
  });

  it("400 con datos inválidos o un pedido que no es un formulario", async () => {
    expect(
      (await alta(formulario("/cilindros", { ...ALTA, gas: "o3" }))).status,
    ).toBe(400);
    expect((await alta(json("/cilindros", ALTA))).status).toBe(400);
    expect(altaCilindro).not.toHaveBeenCalled();
  });

  it("400 si el pedido pesa más de 11 MB, sin leerlo", async () => {
    const req = formulario("/cilindros", ALTA);
    req.headers.set("content-length", String(12 * 1024 * 1024));
    const res = await alta(req);
    expect(res.status).toBe(400);
    expect((await cuerpo(res)).error).toBe("El PDF pesa más de 10 MB");
  });

  it("400 con el mensaje de la base cuando la rechaza", async () => {
    vi.mocked(altaCilindro).mockRejectedValue(
      pgError(
        "22023",
        "el cilindro numero CC-123 sigue en el inventario: darlo de baja antes de registrarlo recargado",
      ),
    );
    const res = await alta(formulario("/cilindros", ALTA));
    expect(res.status).toBe(400);
    expect((await cuerpo(res)).error).toBe(
      "El cilindro numero CC-123 sigue en el inventario: darlo de baja antes de registrarlo recargado",
    );
  });

  it("500 genérico con cualquier otro error", async () => {
    vi.mocked(altaCilindro).mockRejectedValue(new Error("se cayó"));
    const res = await alta(formulario("/cilindros", ALTA));
    expect(res.status).toBe(500);
    expect((await cuerpo(res)).error).not.toContain("se cayó");
  });
});

describe("PUT /api/inventario/cilindros/:id", () => {
  it("200 con el movimiento; quién edita lo pone la sesión", async () => {
    vi.mocked(editarCilindro).mockResolvedValue(9);
    const r = await editar(
      json("/cilindros/2", { ...EDICION, fabricante: "Airgas" }, "PUT"),
      ctx("2"),
    );
    expect(r.status).toBe(200);
    expect(await r.json()).toEqual({ movimiento_id: 9 });
    const [id, pedido, usuario] = vi.mocked(editarCilindro).mock.calls[0];
    expect(id).toBe(2);
    expect(pedido).toMatchObject({
      fabricante: "Airgas",
      certificado: "CERT-9",
    });
    expect(usuario).toBe("ana@example.com");
  });

  it("404 con un id que no es número; 400 sin motivo, sin tocar la base", async () => {
    expect(
      (await editar(json("/cilindros/x", EDICION, "PUT"), ctx("x"))).status,
    ).toBe(404);
    expect(
      (
        await editar(
          json("/cilindros/2", { ...EDICION, motivo: "" }, "PUT"),
          ctx("2"),
        )
      ).status,
    ).toBe(400);
    expect(editarCilindro).not.toHaveBeenCalled();
  });

  it("400 con el mensaje de la base cuando la rechaza", async () => {
    vi.mocked(editarCilindro).mockRejectedValue(
      pgError("22023", "la edicion no cambia ningun dato del cilindro CC-123"),
    );
    const r = await editar(json("/cilindros/2", EDICION, "PUT"), ctx("2"));
    expect(r.status).toBe(400);
    expect((await cuerpo(r)).error).toMatch(/no cambia ningun dato/);
  });
});

describe("movimientos y anulaciones", () => {
  it("201 con el id del movimiento", async () => {
    vi.mocked(registrarMovimientoCilindro).mockResolvedValue(42);
    const res = await movimiento(json("/cilindros/movimientos", CONEXION));
    expect(res.status).toBe(201);
    expect(await res.json()).toEqual({ movimiento_id: 42 });
    expect(registrarMovimientoCilindro).toHaveBeenCalledWith(
      expect.objectContaining({ tipo: "conexion", cilindro_id: 2 }),
      "ana@example.com",
    );
  });

  it("400 sin el sitio de un traslado, o con un JSON roto", async () => {
    expect(
      (
        await movimiento(
          json("/cilindros/movimientos", { ...CONEXION, tipo: "traslado" }),
        )
      ).status,
    ).toBe(400);
    const roto = await movimiento(json("/cilindros/movimientos", "{"));
    expect(roto.status).toBe(400);
    expect((await cuerpo(roto)).error).toBe("Pedido inválido");
    expect(registrarMovimientoCilindro).not.toHaveBeenCalled();
  });

  it("anular: 404 con un id que no es número; 400 con el mensaje de la base", async () => {
    expect(
      (
        await anular(
          json("/cilindros/movimientos/x/anular", { motivo: MOTIVO }),
          ctx("x"),
        )
      ).status,
    ).toBe(404);
    vi.mocked(anularMovimientoCilindro).mockRejectedValue(
      pgError(
        "22023",
        "solo se anula el ultimo movimiento del cilindro numero CC-123",
      ),
    );
    const res = await anular(
      json("/cilindros/movimientos/7/anular", { motivo: MOTIVO }),
      ctx("7"),
    );
    expect(res.status).toBe(400);
    expect(anularMovimientoCilindro).toHaveBeenCalledWith(
      7,
      MOTIVO,
      "ana@example.com",
    );
  });

  it("el certificado: 201, y 400 sin PDF", async () => {
    const ok = await certificado(
      formulario(
        "/cilindros/2/certificado",
        { motivo: MOTIVO },
        { contenido: PDF, nombre: "c.pdf" },
      ),
      ctx("2"),
    );
    expect(ok.status).toBe(201);
    expect(adjuntarCertificado).toHaveBeenCalledWith(
      2,
      expect.objectContaining({ nombre: "c.pdf" }),
      MOTIVO,
      "ana@example.com",
    );
    const sinPdf = await certificado(
      formulario("/cilindros/2/certificado", { motivo: MOTIVO }),
      ctx("2"),
    );
    expect(sinPdf.status).toBe(400);
  });

  it("el certificado: 404 con un id que no es número, sin tocar la base", async () => {
    const res = await certificado(
      formulario(
        "/cilindros/x/certificado",
        { motivo: MOTIVO },
        { contenido: PDF, nombre: "c.pdf" },
      ),
      ctx("x"),
    );
    expect(res.status).toBe(404);
    expect(adjuntarCertificado).not.toHaveBeenCalled();
  });
});

describe("proveedores", () => {
  it("alta: 201 con el id; edición: 200", async () => {
    vi.mocked(altaProveedor).mockResolvedValue(4);
    const res = await altaProv(json("/proveedores", PROVEEDOR));
    expect(res.status).toBe(201);
    expect(await res.json()).toEqual({ proveedor_id: 4 });
    const ed = await editarProv(
      json("/proveedores/4", PROVEEDOR, "PUT"),
      ctx("4"),
    );
    expect(ed.status).toBe(200);
    // Sin provee_mantenimiento (un pedido de antes de V32), va en false.
    expect(editarProveedor).toHaveBeenCalledWith(
      4,
      { ...PROVEEDOR, provee_mantenimiento: false },
      "ana@example.com",
    );
  });

  it("400 si no provee nada, o con el mensaje de la base", async () => {
    expect(
      (
        await altaProv(
          json("/proveedores", { ...PROVEEDOR, provee_cilindros: false }),
        )
      ).status,
    ).toBe(400);
    vi.mocked(altaProveedor).mockRejectedValue(
      pgError("22023", "ya existe el proveedor Gases S.A."),
    );
    const res = await altaProv(json("/proveedores", PROVEEDOR));
    expect((await cuerpo(res)).error).toBe("Ya existe el proveedor Gases S.A.");
  });

  it("edición: 404 con un id que no es número, sin tocar la base", async () => {
    const res = await editarProv(
      json("/proveedores/x", PROVEEDOR, "PUT"),
      ctx("x"),
    );
    expect(res.status).toBe(404);
    expect(editarProveedor).not.toHaveBeenCalled();
  });
});
