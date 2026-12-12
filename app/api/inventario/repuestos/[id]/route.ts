import type { NextRequest } from "next/server";
import {
  RepuestoIdSchema,
  RepuestoSchema,
} from "@/lib/inventario/repuestos/models";
import { editarRepuesto } from "@/lib/inventario/repuestos/repository";
import {
  idDeRuta,
  noEncontrado,
  responderEscritura,
} from "@/lib/inventario/rutas";

export const dynamic = "force-dynamic";

// PUT /api/inventario/repuestos/:id — corrige los datos de un repuesto del
// catálogo (marca, número de parte, descripción, unidad, modelos). El stock no
// se edita: cambia con los movimientos.
export async function PUT(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const id = await idDeRuta(context, RepuestoIdSchema);
  if (id === null) return noEncontrado("Repuesto");
  return responderEscritura({
    cuerpo: () => request.json(),
    esquema: RepuestoSchema,
    escribir: (pedido, usuario) => editarRepuesto(id, pedido, usuario),
    accion: "editando un repuesto",
    status: 200,
  });
}
