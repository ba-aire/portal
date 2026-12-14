import type { NextRequest } from "next/server";
import {
  idDeRuta,
  noEncontrado,
  responderEscritura,
} from "@/lib/inventario/rutas";
import {
  MantenimientoIdSchema,
  RepuestosSchema,
} from "@/lib/mantenimiento/models";
import { registrarRepuestos } from "@/lib/mantenimiento/repository";

export const dynamic = "force-dynamic";

// POST /api/mantenimiento/:id/repuestos — repuestos de uno abierto: los que se
// usaron, los que se llevó el service y los que volvieron.
export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const id = await idDeRuta(context, MantenimientoIdSchema);
  if (id === null) return noEncontrado("Mantenimiento");
  return responderEscritura({
    cuerpo: () => request.json(),
    esquema: RepuestosSchema,
    escribir: async (pedido, usuario) => {
      await registrarRepuestos(id, pedido, usuario);
    },
    accion: "registrando los repuestos de un mantenimiento",
  });
}
