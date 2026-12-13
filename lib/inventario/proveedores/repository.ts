import { queryAiredb } from "@/db/airedb";
import { escribir } from "../repository";
import type { Proveedor, ProveedorPedido } from "./models";

// inventario.proveedores (data V30; el mantenimiento, V32). Se lee la tabla; se escribe solo por
// alta_proveedor y editar_proveedor.

export async function listarProveedores(): Promise<Proveedor[]> {
  return queryAiredb<Proveedor>(
    `SELECT proveedor_id, nombre, provee_cilindros, provee_repuestos,
            provee_mantenimiento
     FROM inventario.proveedores
     ORDER BY lower(nombre)`,
  );
}

/** Da de alta un proveedor. Devuelve su id. */
export async function altaProveedor(
  pedido: ProveedorPedido,
  usuario: string,
): Promise<number> {
  return escribir(async (consulta) => {
    const [fila] = await consulta<{ proveedor_id: number }>(
      "SELECT inventario.alta_proveedor($1, $2, $3, $4, $5) AS proveedor_id",
      [
        pedido.nombre,
        pedido.provee_cilindros,
        pedido.provee_repuestos,
        pedido.provee_mantenimiento,
        usuario,
      ],
    );
    return fila.proveedor_id;
  });
}

/** Cambia el nombre o lo que provee un proveedor. */
export async function editarProveedor(
  id: number,
  pedido: ProveedorPedido,
  usuario: string,
): Promise<void> {
  await escribir((consulta) =>
    consulta("SELECT inventario.editar_proveedor($1, $2, $3, $4, $5, $6)", [
      id,
      pedido.nombre,
      pedido.provee_cilindros,
      pedido.provee_repuestos,
      pedido.provee_mantenimiento,
      usuario,
    ]),
  );
}
