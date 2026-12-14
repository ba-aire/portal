import type { NextRequest } from "next/server";
import { extractQueryParams } from "@/lib/datos/utils";
import {
  PedidoIlegible,
  responderEscritura,
  responderLectura,
} from "@/lib/inventario/rutas";
import { ListarSchema, RegistrarSchema } from "@/lib/mantenimiento/models";
import {
  listarMantenimientos,
  registrarMantenimiento,
} from "@/lib/mantenimiento/repository";

export const dynamic = "force-dynamic";

// GET /api/mantenimiento[?instrument_id=] — los mantenimientos (data V34), del
// más nuevo al más viejo; los de un equipo, para su ficha. Lo ve cualquiera
// con sesión.
export async function GET(request: NextRequest) {
  return responderLectura(async () => {
    const filtro = ListarSchema.safeParse(extractQueryParams(request));
    if (!filtro.success)
      throw new PedidoIlegible(filtro.error.issues[0].message);
    return listarMantenimientos(filtro.data);
  }, "listando los mantenimientos");
}

// POST /api/mantenimiento — registra un mantenimiento de un equipo o de un
// sitio, cerrado o abierto. Un EDITOR o ADMIN, re-chequeado contra `portal`.
export async function POST(request: NextRequest) {
  return responderEscritura({
    cuerpo: () => request.json(),
    esquema: RegistrarSchema,
    escribir: async (pedido, usuario) => ({
      mantenimiento_id: await registrarMantenimiento(pedido, usuario),
    }),
    accion: "registrando un mantenimiento",
  });
}
