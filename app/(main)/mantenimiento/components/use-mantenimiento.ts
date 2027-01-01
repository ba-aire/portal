"use client";

import { useCallback } from "react";
import { leer, useLectura } from "@/hooks/useLectura";
import type { Instrumento } from "@/lib/inventario/models";
import type { Repuesto } from "@/lib/inventario/repuestos/models";
import type {
  Mantenimiento,
  MantenimientoConAsientos,
} from "@/lib/mantenimiento/models";

const SIN_REPUESTOS: Repuesto[] = [];

async function pedirTodos() {
  const [mantenimientos, instrumentos, repuestos] = await Promise.all([
    leer<Mantenimiento[]>("/api/mantenimiento"),
    leer<Instrumento[]>("/api/inventario/instrumentos"),
    leer<Repuesto[]>("/api/inventario/repuestos"),
  ]);
  return { mantenimientos, instrumentos, repuestos };
}

/**
 * Lo que leen las pantallas de Mantenimiento: los mantenimientos, los equipos
 * (dónde está cada uno, cuál está afuera) y los repuestos con su stock (los
 * formularios ofrecen de dónde sale cada uno). `recargar` va después de cada
 * escritura.
 */
export function useMantenimientos() {
  const { datos, ...lectura } = useLectura(pedirTodos);
  return {
    mantenimientos: datos?.mantenimientos ?? null,
    instrumentos: datos?.instrumentos ?? null,
    repuestos: datos?.repuestos ?? SIN_REPUESTOS,
    ...lectura,
  };
}

/** Un mantenimiento con sus asientos, para su ficha. */
export function useMantenimiento(id: number) {
  const pedido = useCallback(async () => {
    const [mantenimiento, repuestos] = await Promise.all([
      leer<MantenimientoConAsientos>(`/api/mantenimiento/${id}`),
      leer<Repuesto[]>("/api/inventario/repuestos"),
    ]);
    return { mantenimiento, repuestos };
  }, [id]);
  const { datos, ...lectura } = useLectura(pedido);
  return {
    mantenimiento: datos?.mantenimiento ?? null,
    repuestos: datos?.repuestos ?? SIN_REPUESTOS,
    ...lectura,
  };
}
