import type { NextRequest } from "next/server";
import {
  idDeRuta,
  noEncontrado,
  responderEscritura,
} from "@/lib/inventario/rutas";
import {
  ConMotivoSchema,
  MantenimientoIdSchema,
} from "@/lib/mantenimiento/models";
import { conMotivo } from "@/lib/mantenimiento/repository";

export const dynamic = "force-dynamic";

// POST /api/mantenimiento/:id/reabrir — deja sin efecto el cierre y anula los
// repuestos que se usaron o devolvieron al cerrar.
export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const id = await idDeRuta(context, MantenimientoIdSchema);
  if (id === null) return noEncontrado("Mantenimiento");
  return responderEscritura({
    cuerpo: () => request.json(),
    esquema: ConMotivoSchema,
    escribir: async ({ motivo }, usuario) => ({
      asiento_id: await conMotivo("reabrir", id, motivo, usuario),
    }),
    accion: "reabriendo un mantenimiento",
  });
}
