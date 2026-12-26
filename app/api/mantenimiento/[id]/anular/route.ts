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

// POST /api/mantenimiento/:id/anular — el mantenimiento no cuenta y todos sus
// repuestos se anulan (el stock vuelve). La salida que lo abrió queda.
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
      asiento_id: await conMotivo("anular", id, motivo, usuario),
    }),
    accion: "anulando un mantenimiento",
  });
}
