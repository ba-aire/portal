"use client";

import { useCallback } from "react";
import { leer, useLectura } from "@/hooks/useLectura";
import type { Proveedor } from "@/lib/inventario/proveedores/models";
import type {
  MovimientoStock,
  Repuesto,
} from "@/lib/inventario/repuestos/models";

const SIN_PROVEEDORES: Proveedor[] = [];

/**
 * Lo que necesita la vista de Repuestos: el catálogo con su stock, los
 * proveedores (para los ingresos) y, si se pide un repuesto, su libro.
 * `recargar` se llama después de cada escritura.
 */
export function useRepuestos({ repuesto_id }: { repuesto_id?: number } = {}) {
  const pedido = useCallback(async () => {
    const [repuestos, proveedores, movimientos] = await Promise.all([
      leer<Repuesto[]>("/api/inventario/repuestos"),
      leer<Proveedor[]>("/api/inventario/proveedores"),
      repuesto_id
        ? leer<MovimientoStock[]>(
            `/api/inventario/repuestos/movimientos?repuesto_id=${repuesto_id}`,
          )
        : null,
    ]);
    return { repuestos, proveedores, movimientos };
  }, [repuesto_id]);
  const { datos, ...lectura } = useLectura(pedido);

  return {
    repuestos: datos?.repuestos ?? null,
    proveedores: datos?.proveedores ?? SIN_PROVEEDORES,
    movimientos: datos?.movimientos ?? null,
    ...lectura,
  };
}
