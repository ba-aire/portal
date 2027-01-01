"use client";

import { useCallback } from "react";
import { leer, useLectura } from "@/hooks/useLectura";
import type { Instrumento, Movimiento } from "@/lib/inventario/models";
import type { Repuesto } from "@/lib/inventario/repuestos/models";
import type { Mantenimiento } from "@/lib/mantenimiento/models";

// Fijas: una lista nueva en cada dibujo haría recalcular lo que depende de ella.
const SIN_MANTENIMIENTOS: Mantenimiento[] = [];
const SIN_REPUESTOS: Repuesto[] = [];

/**
 * Lo que necesita una vista del inventario: los equipos y, si se pide un
 * equipo, su log (la ficha arma el recorrido con él). `recargar` se llama
 * después de cada escritura.
 */
export function useInventario({
  instrument_id,
}: {
  /** El equipo cuyo log se lee. Sin él, solo los equipos. */
  instrument_id?: number;
} = {}) {
  const pedido = useCallback(async () => {
    // Con el equipo (su ficha): sus mantenimientos, que van en la misma
    // historia, y el catálogo de repuestos, para registrar uno (data V34).
    const [instrumentos, movimientos, mantenimientos, repuestos] =
      await Promise.all([
        leer<Instrumento[]>("/api/inventario/instrumentos"),
        instrument_id
          ? leer<Movimiento[]>(
              `/api/inventario/movimientos?instrument_id=${instrument_id}`,
            )
          : null,
        instrument_id
          ? leer<Mantenimiento[]>(
              `/api/mantenimiento?instrument_id=${instrument_id}`,
            )
          : SIN_MANTENIMIENTOS,
        instrument_id
          ? leer<Repuesto[]>("/api/inventario/repuestos")
          : SIN_REPUESTOS,
      ]);
    return { instrumentos, movimientos, mantenimientos, repuestos };
  }, [instrument_id]);
  const { datos, ...lectura } = useLectura(pedido);

  return {
    instrumentos: datos?.instrumentos ?? null,
    movimientos: datos?.movimientos ?? null,
    mantenimientos: datos?.mantenimientos ?? SIN_MANTENIMIENTOS,
    repuestos: datos?.repuestos ?? SIN_REPUESTOS,
    ...lectura,
  };
}
