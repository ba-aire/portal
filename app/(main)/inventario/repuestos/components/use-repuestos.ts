"use client";

import { useCallback, useEffect, useState } from "react";
import type { Proveedor } from "@/lib/inventario/proveedores/models";
import type {
  MovimientoStock,
  Repuesto,
} from "@/lib/inventario/repuestos/models";
import { leer } from "../../components/use-inventario";

/**
 * Lo que necesita la vista de Repuestos: el catálogo con su stock, los
 * proveedores (para los ingresos) y, si se pide un repuesto, su libro.
 * `recargar` se llama después de cada escritura.
 */
export function useRepuestos({ repuesto_id }: { repuesto_id?: number } = {}) {
  const [repuestos, setRepuestos] = useState<Repuesto[] | null>(null);
  const [proveedores, setProveedores] = useState<Proveedor[]>([]);
  const [movimientos, setMovimientos] = useState<MovimientoStock[] | null>(
    null,
  );
  const [error, setError] = useState<string | null>(null);
  const [cargando, setCargando] = useState(true);

  const recargar = useCallback(async () => {
    setCargando(true);
    try {
      const [r, p, m] = await Promise.all([
        leer<Repuesto[]>("/api/inventario/repuestos"),
        leer<Proveedor[]>("/api/inventario/proveedores"),
        repuesto_id
          ? leer<MovimientoStock[]>(
              `/api/inventario/repuestos/movimientos?repuesto_id=${repuesto_id}`,
            )
          : Promise.resolve(null),
      ]);
      setRepuestos(r);
      setProveedores(p);
      setMovimientos(m);
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Error inesperado");
    } finally {
      setCargando(false);
    }
  }, [repuesto_id]);

  useEffect(() => {
    recargar();
  }, [recargar]);

  return { repuestos, proveedores, movimientos, error, cargando, recargar };
}
