import type { NextRequest } from "next/server";
import { ProveedorSchema } from "@/lib/inventario/proveedores/models";
import {
  altaProveedor,
  listarProveedores,
} from "@/lib/inventario/proveedores/repository";
import { responderEscritura, responderLectura } from "@/lib/inventario/rutas";

export const dynamic = "force-dynamic";

// GET /api/inventario/proveedores — los proveedores de cilindros y repuestos.
export async function GET() {
  return responderLectura(listarProveedores, "listando los proveedores");
}

// POST /api/inventario/proveedores — da de alta un proveedor.
export async function POST(request: NextRequest) {
  return responderEscritura({
    cuerpo: () => request.json(),
    esquema: ProveedorSchema,
    escribir: async (pedido, usuario) => ({
      proveedor_id: await altaProveedor(pedido, usuario),
    }),
    accion: "dando de alta un proveedor",
  });
}
