import type { NextRequest } from "next/server";
import {
  AnularCilindroSchema,
  MovimientoCilindroIdSchema,
} from "@/lib/inventario/cilindros/models";
import { anularMovimientoCilindro } from "@/lib/inventario/cilindros/repository";
import {
  idDeRuta,
  noEncontrado,
  responderEscritura,
} from "@/lib/inventario/rutas";

export const dynamic = "force-dynamic";

// POST /api/inventario/cilindros/movimientos/:id/anular — deja sin efecto el
// ÚLTIMO movimiento de un cilindro (la base rechaza cualquier otro). Anular una
// conexión también reconecta al cilindro que había desconectado.
export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const id = await idDeRuta(context, MovimientoCilindroIdSchema);
  if (id === null) return noEncontrado("Movimiento");
  return responderEscritura({
    cuerpo: () => request.json(),
    esquema: AnularCilindroSchema,
    escribir: async ({ motivo }, usuario) => ({
      movimiento_id: await anularMovimientoCilindro(id, motivo, usuario),
    }),
    accion: "anulando un movimiento de cilindro",
  });
}
