"use client";

import { useCallback, useEffect, useState } from "react";
import type { Instrumento } from "@/lib/inventario/models";
import type { Repuesto } from "@/lib/inventario/repuestos/models";
import type {
  Mantenimiento,
  MantenimientoConAsientos,
} from "@/lib/mantenimiento/models";
import { leer } from "../../inventario/components/use-inventario";

/**
 * Lo que leen las pantallas de Mantenimiento: los mantenimientos, los equipos
 * (dónde está cada uno, cuál está afuera) y los repuestos con su stock (los
 * formularios ofrecen de dónde sale cada uno). `recargar` va después de cada
 * escritura.
 */
export function useMantenimientos() {
  const [mantenimientos, setMantenimientos] = useState<Mantenimiento[] | null>(
    null,
  );
  const [instrumentos, setInstrumentos] = useState<Instrumento[] | null>(null);
  const [repuestos, setRepuestos] = useState<Repuesto[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [cargando, setCargando] = useState(true);

  const recargar = useCallback(async () => {
    setCargando(true);
    try {
      const [m, i, r] = await Promise.all([
        leer<Mantenimiento[]>("/api/mantenimiento"),
        leer<Instrumento[]>("/api/inventario/instrumentos"),
        leer<Repuesto[]>("/api/inventario/repuestos"),
      ]);
      setMantenimientos(m);
      setInstrumentos(i);
      setRepuestos(r);
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Error inesperado");
    } finally {
      setCargando(false);
    }
  }, []);

  useEffect(() => {
    recargar();
  }, [recargar]);

  return { mantenimientos, instrumentos, repuestos, error, cargando, recargar };
}

/** Un mantenimiento con sus asientos, para su ficha. */
export function useMantenimiento(id: number) {
  const [mantenimiento, setMantenimiento] =
    useState<MantenimientoConAsientos | null>(null);
  const [repuestos, setRepuestos] = useState<Repuesto[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [cargando, setCargando] = useState(true);

  const recargar = useCallback(async () => {
    setCargando(true);
    try {
      const [m, r] = await Promise.all([
        leer<MantenimientoConAsientos>(`/api/mantenimiento/${id}`),
        leer<Repuesto[]>("/api/inventario/repuestos"),
      ]);
      setMantenimiento(m);
      setRepuestos(r);
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Error inesperado");
    } finally {
      setCargando(false);
    }
  }, [id]);

  useEffect(() => {
    recargar();
  }, [recargar]);

  return { mantenimiento, repuestos, error, cargando, recargar };
}
