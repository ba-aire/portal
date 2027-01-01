"use client";

import { useCallback } from "react";
import { leer, useLectura } from "@/hooks/useLectura";
import type {
  Cilindro,
  MovimientoCilindro,
} from "@/lib/inventario/cilindros/models";
import type { Proveedor } from "@/lib/inventario/proveedores/models";

const SIN_PROVEEDORES: Proveedor[] = [];

/**
 * Lo que necesita la vista de Cilindros: los cilindros, los proveedores (para
 * el alta) y, si se pide un cilindro, su log. `recargar` se llama después de
 * cada escritura.
 */
export function useCilindros({ cilindro_id }: { cilindro_id?: number } = {}) {
  const pedido = useCallback(async () => {
    const [cilindros, proveedores, movimientos] = await Promise.all([
      leer<Cilindro[]>("/api/inventario/cilindros"),
      leer<Proveedor[]>("/api/inventario/proveedores"),
      cilindro_id
        ? leer<MovimientoCilindro[]>(
            `/api/inventario/cilindros/movimientos?cilindro_id=${cilindro_id}`,
          )
        : null,
    ]);
    return { cilindros, proveedores, movimientos };
  }, [cilindro_id]);
  const { datos, ...lectura } = useLectura(pedido);

  return {
    cilindros: datos?.cilindros ?? null,
    proveedores: datos?.proveedores ?? SIN_PROVEEDORES,
    movimientos: datos?.movimientos ?? null,
    ...lectura,
  };
}
