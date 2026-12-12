import type { NextRequest } from "next/server";
import {
  AnularStockSchema,
  MovimientoStockIdSchema,
} from "@/lib/inventario/repuestos/models";
import { anularMovimientoStock } from "@/lib/inventario/repuestos/repository";
import {
  idDeRuta,
  noEncontrado,
  responderEscritura,
} from "@/lib/inventario/rutas";

export const dynamic = "force-dynamic";

// POST /api/inventario/repuestos/movimientos/:id/anular — deja sin efecto un
// movimiento del libro, el que sea, mientras el saldo no quede negativo en
// ningún momento (lo verifica la base).
export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const id = await idDeRuta(context, MovimientoStockIdSchema);
  if (id === null) return noEncontrado("Movimiento");
  return responderEscritura({
    cuerpo: () => request.json(),
    esquema: AnularStockSchema,
    escribir: async ({ motivo }, usuario) => ({
      movimiento_id: await anularMovimientoStock(id, motivo, usuario),
    }),
    accion: "anulando un movimiento de stock",
  });
}
