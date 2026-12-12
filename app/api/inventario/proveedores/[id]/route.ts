import type { NextRequest } from "next/server";
import {
  ProveedorIdSchema,
  ProveedorSchema,
} from "@/lib/inventario/proveedores/models";
import { editarProveedor } from "@/lib/inventario/proveedores/repository";
import {
  idDeRuta,
  noEncontrado,
  responderEscritura,
} from "@/lib/inventario/rutas";

export const dynamic = "force-dynamic";

// PUT /api/inventario/proveedores/:id — cambia el nombre o lo que provee.
export async function PUT(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const id = await idDeRuta(context, ProveedorIdSchema);
  if (id === null) return noEncontrado("Proveedor");
  return responderEscritura({
    cuerpo: () => request.json(),
    esquema: ProveedorSchema,
    escribir: (pedido, usuario) => editarProveedor(id, pedido, usuario),
    accion: "editando un proveedor",
    status: 200,
  });
}
