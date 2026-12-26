import { z } from "zod";

// Los proveedores de cilindros, de repuestos (inventario.proveedores, data
// V30) y de mantenimiento de los equipos (data V32). Una sola tabla: cada
// proveedor dice qué provee. Suelen ser otros, pero un mismo proveedor puede
// estar marcado para varios rubros. El alta de un cilindro solo acepta un
// proveedor de cilindros, el ingreso de un repuesto uno de repuestos y el pase
// de un equipo a mantenimiento uno de mantenimiento: lo verifica la base.

export const ProveedorIdSchema = z.coerce.number().int().positive();

const datos = {
  nombre: z
    .string()
    .trim()
    .min(2, "El nombre necesita al menos 2 caracteres")
    .max(200, "El nombre no puede pasar de 200 caracteres"),
  provee_cilindros: z.boolean(),
  provee_repuestos: z.boolean(),
  // Optativo en el pedido: un cliente anterior a V32 no lo manda.
  provee_mantenimiento: z.boolean().default(false),
};

const proveeAlgo = (p: {
  provee_cilindros: boolean;
  provee_repuestos: boolean;
  provee_mantenimiento: boolean;
}) => p.provee_cilindros || p.provee_repuestos || p.provee_mantenimiento;
const PROVEE_ALGO = "Un proveedor provee cilindros, repuestos o mantenimiento";

export const ProveedorSchema = z
  .object(datos)
  .refine(proveeAlgo, { message: PROVEE_ALGO });
export type ProveedorPedido = z.infer<typeof ProveedorSchema>;

export type Rubro = "cilindros" | "repuestos" | "mantenimiento";

/** Una fila de inventario.proveedores. */
export type Proveedor = {
  proveedor_id: number;
  nombre: string;
  provee_cilindros: boolean;
  provee_repuestos: boolean;
  provee_mantenimiento: boolean;
};

/** Si el proveedor provee ese rubro. */
export function provee(p: Proveedor, rubro: Rubro): boolean {
  if (rubro === "cilindros") return p.provee_cilindros;
  if (rubro === "repuestos") return p.provee_repuestos;
  return p.provee_mantenimiento;
}

/** Los que proveen ese rubro, por nombre. */
export function proveedoresDe(proveedores: Proveedor[], rubro: Rubro) {
  return proveedores
    .filter((p) => provee(p, rubro))
    .sort((a, b) => a.nombre.localeCompare(b.nombre, "es"));
}
