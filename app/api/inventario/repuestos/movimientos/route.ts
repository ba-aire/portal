import type { NextRequest } from "next/server";
import {
  ListarMovimientosStockSchema,
  MovimientoStockSchema,
} from "@/lib/inventario/repuestos/models";
import {
  listarMovimientosStock,
  registrarMovimientoStock,
} from "@/lib/inventario/repuestos/repository";
import {
  PedidoIlegible,
  responderEscritura,
  responderLectura,
} from "@/lib/inventario/rutas";

export const dynamic = "force-dynamic";

// GET /api/inventario/repuestos/movimientos?repuesto_id=4 — el libro de un
// repuesto. Siempre de uno.
export async function GET(request: NextRequest) {
  return responderLectura(async () => {
    const parsed = ListarMovimientosStockSchema.safeParse(
      Object.fromEntries(request.nextUrl.searchParams),
    );
    if (!parsed.success) {
      throw new PedidoIlegible("Falta el repuesto (repuesto_id)");
    }
    return listarMovimientosStock(parsed.data.repuesto_id);
  }, "listando el libro del repuesto");
}

// POST /api/inventario/repuestos/movimientos — un ingreso, un traslado o un
// ajuste. Los consumos no: se registran desde el mantenimiento.
export async function POST(request: NextRequest) {
  return responderEscritura({
    cuerpo: () => request.json(),
    esquema: MovimientoStockSchema,
    escribir: async (pedido, usuario) => ({
      movimiento_id: await registrarMovimientoStock(pedido, usuario),
    }),
    accion: "registrando un movimiento de stock",
  });
}
