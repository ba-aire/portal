import type { NextRequest } from "next/server";
import { AltaCilindroSchema } from "@/lib/inventario/cilindros/models";
import {
  altaCilindro,
  listarCilindros,
} from "@/lib/inventario/cilindros/repository";
import {
  leerFormularioConPdf,
  responderEscritura,
  responderLectura,
} from "@/lib/inventario/rutas";

export const dynamic = "force-dynamic";

// GET /api/inventario/cilindros — todos los cilindros como están hoy, también
// los de baja. Lo ve cualquiera con sesión.
export async function GET() {
  return responderLectura(listarCilindros, "listando los cilindros");
}

// POST /api/inventario/cilindros — da de alta un cilindro en un sitio. Es un
// formulario: `datos` (JSON) y, opcional, `pdf` (el certificado), que se
// adjunta en la misma transacción.
export async function POST(request: NextRequest) {
  return responderEscritura({
    cuerpo: () => leerFormularioConPdf(request),
    esquema: AltaCilindroSchema,
    escribir: async (pedido, usuario) => ({
      cilindro_id: await altaCilindro(pedido, usuario),
    }),
    accion: "dando de alta un cilindro",
  });
}
