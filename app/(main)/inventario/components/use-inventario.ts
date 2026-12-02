"use client";

import { useCallback, useEffect, useState } from "react";
import { withBasePath } from "@/lib/base-path";
import type { Instrumento, Movimiento } from "@/lib/inventario/models";

async function leer<T>(url: string): Promise<T> {
  const res = await fetch(withBasePath(url));
  const cuerpo = await res.json().catch(() => null);
  if (!res.ok) throw new Error(cuerpo?.error ?? "Error al leer el inventario");
  return cuerpo as T;
}

/**
 * Lo que necesita una vista del inventario: los equipos y, si se pide, el log
 * (filtrado por equipo o por estación en la base). `recargar` se llama
 * después de cada escritura.
 */
export function useInventario({
  movimientos: conMovimientos = false,
  instrument_id,
  station_code,
}: {
  movimientos?: boolean;
  instrument_id?: number;
  station_code?: string | null;
} = {}) {
  const [instrumentos, setInstrumentos] = useState<Instrumento[] | null>(null);
  const [movimientos, setMovimientos] = useState<Movimiento[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [cargando, setCargando] = useState(true);

  const recargar = useCallback(async () => {
    setCargando(true);
    const q = new URLSearchParams();
    if (instrument_id) q.set("instrument_id", String(instrument_id));
    if (station_code) q.set("station_code", station_code);
    try {
      const [i, m] = await Promise.all([
        leer<Instrumento[]>("/api/inventario/instrumentos"),
        conMovimientos
          ? leer<Movimiento[]>(`/api/inventario/movimientos?${q}`)
          : Promise.resolve(null),
      ]);
      setInstrumentos(i);
      setMovimientos(m);
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Error inesperado");
    } finally {
      setCargando(false);
    }
  }, [conMovimientos, instrument_id, station_code]);

  useEffect(() => {
    recargar();
  }, [recargar]);

  return { instrumentos, movimientos, error, cargando, recargar };
}
