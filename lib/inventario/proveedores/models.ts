import { z } from "zod";

// Los proveedores de cilindros y de repuestos (inventario.proveedores, data
// V30). Una sola tabla para los dos: cada proveedor dice qué provee. Los de
// cilindros y los de repuestos suelen ser otros, pero un mismo proveedor puede
// estar marcado para los dos. El alta de un cilindro solo acepta un proveedor
// de cilindros, y el ingreso de un repuesto uno de repuestos: lo verifica la
// base.

export const ProveedorIdSchema = z.coerce.number().int().positive();

const datos = {
  nombre: z
    .string()
    .trim()
    .min(2, "El nombre necesita al menos 2 caracteres")
    .max(200, "El nombre no puede pasar de 200 caracteres"),
  provee_cilindros: z.boolean(),
  provee_repuestos: z.boolean(),
};

const proveeAlgo = (p: {
  provee_cilindros: boolean;
  provee_repuestos: boolean;
}) => p.provee_cilindros || p.provee_repuestos;
const PROVEE_ALGO = "Un proveedor provee cilindros, repuestos o los dos";

export const ProveedorSchema = z
  .object(datos)
  .refine(proveeAlgo, { message: PROVEE_ALGO });
export type ProveedorPedido = z.infer<typeof ProveedorSchema>;

export type Rubro = "cilindros" | "repuestos";

/** Una fila de inventario.proveedores. */
export type Proveedor = {
  proveedor_id: number;
  nombre: string;
  provee_cilindros: boolean;
  provee_repuestos: boolean;
};

/** Los que proveen ese rubro, por nombre. */
export function proveedoresDe(proveedores: Proveedor[], rubro: Rubro) {
  return proveedores
    .filter((p) =>
      rubro === "cilindros" ? p.provee_cilindros : p.provee_repuestos,
    )
    .sort((a, b) => a.nombre.localeCompare(b.nombre, "es"));
}
