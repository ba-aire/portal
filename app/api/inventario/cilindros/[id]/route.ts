import type { NextRequest } from "next/server";
import {
  CilindroIdSchema,
  EdicionCilindroSchema,
} from "@/lib/inventario/cilindros/models";
import { editarCilindro } from "@/lib/inventario/cilindros/repository";
import {
  idDeRuta,
  noEncontrado,
  responderEscritura,
} from "@/lib/inventario/rutas";

export const dynamic = "force-dynamic";

// PUT /api/inventario/cilindros/:id — corrige los datos de un cilindro (data
// V33, editar_cilindro): todos como quedan, salvo el gas. Queda en su historia
// como una edición, que no se anula: se deshace editando de nuevo.
export async function PUT(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const id = await idDeRuta(context, CilindroIdSchema);
  if (id === null) return noEncontrado("Cilindro");
  return responderEscritura({
    cuerpo: () => request.json(),
    esquema: EdicionCilindroSchema,
    escribir: async (pedido, usuario) => ({
      movimiento_id: await editarCilindro(id, pedido, usuario),
    }),
    accion: "editando un cilindro",
    status: 200,
  });
}
