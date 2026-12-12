"use client";

import { useCallback, useEffect, useState } from "react";
import type {
  Cilindro,
  MovimientoCilindro,
} from "@/lib/inventario/cilindros/models";
import type { Proveedor } from "@/lib/inventario/proveedores/models";
import { leer } from "../../components/use-inventario";

/**
 * Lo que necesita la vista de Cilindros: los cilindros, los proveedores (para
 * el alta) y, si se pide un cilindro, su log. `recargar` se llama después de
 * cada escritura.
 */
export function useCilindros({ cilindro_id }: { cilindro_id?: number } = {}) {
  const [cilindros, setCilindros] = useState<Cilindro[] | null>(null);
  const [proveedores, setProveedores] = useState<Proveedor[]>([]);
  const [movimientos, setMovimientos] = useState<MovimientoCilindro[] | null>(
    null,
  );
  const [error, setError] = useState<string | null>(null);
  const [cargando, setCargando] = useState(true);

  const recargar = useCallback(async () => {
    setCargando(true);
    try {
      const [c, p, m] = await Promise.all([
        leer<Cilindro[]>("/api/inventario/cilindros"),
        leer<Proveedor[]>("/api/inventario/proveedores"),
        cilindro_id
          ? leer<MovimientoCilindro[]>(
              `/api/inventario/cilindros/movimientos?cilindro_id=${cilindro_id}`,
            )
          : Promise.resolve(null),
      ]);
      setCilindros(c);
      setProveedores(p);
      setMovimientos(m);
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Error inesperado");
    } finally {
      setCargando(false);
    }
  }, [cilindro_id]);

  useEffect(() => {
    recargar();
  }, [recargar]);

  return { cilindros, proveedores, movimientos, error, cargando, recargar };
}
