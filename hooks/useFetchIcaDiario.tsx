"use client";

import { useEffect, useState } from "react";
import { withBasePath } from "@/lib/base-path";
import type { IcaDiario, Indice } from "@/lib/ica/models";

// El índice diario cambia una vez por día (al cerrar el día) o con una
// revisión o carga manual: abrir y cerrar el popup no lo vuelve a pedir.
const VIGENCIA_MS = 10 * 60 * 1000;

const cache = new Map<string, { vence: number; pedido: Promise<IcaDiario> }>();

async function pedir(indice: Indice, estacion: string): Promise<IcaDiario> {
  const params = new URLSearchParams({ indice, estacion });
  const res = await fetch(withBasePath(`/api/ica/diario?${params}`));
  if (!res.ok) {
    const cuerpo = await res.json().catch(() => null);
    throw new Error(cuerpo?.error ?? "Error al obtener el índice diario");
  }
  return (await res.json()) as IcaDiario;
}

function obtener(indice: Indice, estacion: string): Promise<IcaDiario> {
  const clave = `${indice}|${estacion}`;
  const guardado = cache.get(clave);
  if (guardado && guardado.vence > Date.now()) return guardado.pedido;
  const pedido = pedir(indice, estacion);
  cache.set(clave, { vence: Date.now() + VIGENCIA_MS, pedido });
  // Un error no queda guardado: al abrir de nuevo, se vuelve a pedir.
  pedido.catch(() => cache.delete(clave));
  return pedido;
}

/** El índice diario de una estación, para el calendario de su popup. */
export default function useFetchIcaDiario(indice: Indice, estacion: string) {
  const [data, setData] = useState<IcaDiario | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let vigente = true;
    setError(null);
    obtener(indice, estacion)
      .then((d) => vigente && setData(d))
      .catch((e: unknown) => {
        if (vigente) setError(e instanceof Error ? e.message : String(e));
      });
    // Si cambia el índice o la estación antes de que llegue, se descarta.
    return () => {
      vigente = false;
    };
  }, [indice, estacion]);

  // Lo de otro índice u otra estación no se muestra mientras llega lo nuevo.
  const actual =
    data?.indice === indice && data.estacion === estacion ? data : null;
  return { data: actual, error };
}
