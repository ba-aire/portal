import type { NextRequest } from "next/server";
import { RepuestoSchema } from "@/lib/inventario/repuestos/models";
import {
  altaRepuesto,
  listarRepuestos,
} from "@/lib/inventario/repuestos/repository";
import { responderEscritura, responderLectura } from "@/lib/inventario/rutas";

export const dynamic = "force-dynamic";

// GET /api/inventario/repuestos — el catálogo con el stock de cada repuesto
// por sitio. Lo ve cualquiera con sesión.
export async function GET() {
  return responderLectura(listarRepuestos, "listando los repuestos");
}

// POST /api/inventario/repuestos — agrega un repuesto al catálogo, sin stock:
// el stock entra con un ingreso.
export async function POST(request: NextRequest) {
  return responderEscritura({
    cuerpo: () => request.json(),
    esquema: RepuestoSchema,
    escribir: async (pedido, usuario) => ({
      repuesto_id: await altaRepuesto(pedido, usuario),
    }),
    accion: "dando de alta un repuesto",
  });
}
