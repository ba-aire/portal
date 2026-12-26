"use client";

import { useCallback, useEffect, useState } from "react";
import { withBasePath } from "@/lib/base-path";
import type { Instrumento, Movimiento } from "@/lib/inventario/models";
import type { Repuesto } from "@/lib/inventario/repuestos/models";
import type { Mantenimiento } from "@/lib/mantenimiento/models";

export async function leer<T>(url: string): Promise<T> {
  const res = await fetch(withBasePath(url));
  const cuerpo = await res.json().catch(() => null);
  if (!res.ok) throw new Error(cuerpo?.error ?? "Error al leer el inventario");
  return cuerpo as T;
}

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
  const [instrumentos, setInstrumentos] = useState<Instrumento[] | null>(null);
  const [movimientos, setMovimientos] = useState<Movimiento[] | null>(null);
  // Con el equipo (su ficha): sus mantenimientos, que van en la misma
  // historia, y el catálogo de repuestos, para registrar uno (data V34).
  const [mantenimientos, setMantenimientos] = useState<Mantenimiento[]>([]);
  const [repuestos, setRepuestos] = useState<Repuesto[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [cargando, setCargando] = useState(true);

  const recargar = useCallback(async () => {
    setCargando(true);
    try {
      const [i, m, mant, r] = await Promise.all([
        leer<Instrumento[]>("/api/inventario/instrumentos"),
        instrument_id
          ? leer<Movimiento[]>(
              `/api/inventario/movimientos?instrument_id=${instrument_id}`,
            )
          : Promise.resolve(null),
        instrument_id
          ? leer<Mantenimiento[]>(
              `/api/mantenimiento?instrument_id=${instrument_id}`,
            )
          : Promise.resolve([]),
        instrument_id
          ? leer<Repuesto[]>("/api/inventario/repuestos")
          : Promise.resolve([]),
      ]);
      setInstrumentos(i);
      setMovimientos(m);
      setMantenimientos(mant);
      setRepuestos(r);
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Error inesperado");
    } finally {
      setCargando(false);
    }
  }, [instrument_id]);

  useEffect(() => {
    recargar();
  }, [recargar]);

  return {
    instrumentos,
    movimientos,
    mantenimientos,
    repuestos,
    error,
    cargando,
    recargar,
  };
}
