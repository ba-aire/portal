"use client";

import { useCallback, useEffect, useState } from "react";
import { withBasePath } from "@/lib/base-path";
import type {
  HistoriaEquipo,
  Instrumento,
  Movimiento,
} from "@/lib/inventario/models";

async function leer<T>(url: string): Promise<T> {
  const res = await fetch(withBasePath(url));
  const cuerpo = await res.json().catch(() => null);
  if (!res.ok) throw new Error(cuerpo?.error ?? "Error al leer el inventario");
  return cuerpo as T;
}

/**
 * Lo que necesita una vista del inventario: los equipos y, si se pide un
 * equipo, su log y su historia de ubicaciones y estados. `recargar` se llama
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
  const [historia, setHistoria] = useState<HistoriaEquipo | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [cargando, setCargando] = useState(true);

  const recargar = useCallback(async () => {
    setCargando(true);
    try {
      const [i, m, h] = await Promise.all([
        leer<Instrumento[]>("/api/inventario/instrumentos"),
        instrument_id
          ? leer<Movimiento[]>(
              `/api/inventario/movimientos?instrument_id=${instrument_id}`,
            )
          : Promise.resolve(null),
        instrument_id
          ? leer<HistoriaEquipo>(
              `/api/inventario/historia?instrument_id=${instrument_id}`,
            )
          : Promise.resolve(null),
      ]);
      setInstrumentos(i);
      setMovimientos(m);
      setHistoria(h);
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

  return { instrumentos, movimientos, historia, error, cargando, recargar };
}
