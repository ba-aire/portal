import type { NextRequest } from "next/server";
import {
  idDeRuta,
  noEncontrado,
  responderEscritura,
} from "@/lib/inventario/rutas";
import {
  CerrarSchema,
  MantenimientoIdSchema,
} from "@/lib/mantenimiento/models";
import { cerrarMantenimiento } from "@/lib/mantenimiento/repository";

export const dynamic = "force-dynamic";

// POST /api/mantenimiento/:id/cerrar — cierra uno abierto. La base lo rechaza
// si quedan repuestos llevados sin usar ni devolver.
export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const id = await idDeRuta(context, MantenimientoIdSchema);
  if (id === null) return noEncontrado("Mantenimiento");
  return responderEscritura({
    cuerpo: () => request.json(),
    esquema: CerrarSchema,
    escribir: async (pedido, usuario) => ({
      asiento_id: await cerrarMantenimiento(id, pedido, usuario),
    }),
    accion: "cerrando un mantenimiento",
  });
}
