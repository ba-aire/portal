import type { NextRequest } from "next/server";
import {
  ListarMovimientosCilindroSchema,
  MovimientoCilindroSchema,
} from "@/lib/inventario/cilindros/models";
import {
  listarMovimientosCilindro,
  registrarMovimientoCilindro,
} from "@/lib/inventario/cilindros/repository";
import {
  PedidoIlegible,
  responderEscritura,
  responderLectura,
} from "@/lib/inventario/rutas";

export const dynamic = "force-dynamic";

// GET /api/inventario/cilindros/movimientos?cilindro_id=3 — el log de un
// cilindro. Siempre de uno: el log entero no se lista.
export async function GET(request: NextRequest) {
  return responderLectura(async () => {
    const parsed = ListarMovimientosCilindroSchema.safeParse(
      Object.fromEntries(request.nextUrl.searchParams),
    );
    if (!parsed.success) {
      throw new PedidoIlegible("Falta el cilindro (cilindro_id)");
    }
    return listarMovimientosCilindro(parsed.data.cilindro_id);
  }, "listando los movimientos del cilindro");
}

// POST /api/inventario/cilindros/movimientos — traslada, conecta, desconecta o
// da de baja un cilindro.
export async function POST(request: NextRequest) {
  return responderEscritura({
    cuerpo: () => request.json(),
    esquema: MovimientoCilindroSchema,
    escribir: async (pedido, usuario) => ({
      movimiento_id: await registrarMovimientoCilindro(pedido, usuario),
    }),
    accion: "registrando un movimiento de cilindro",
  });
}
