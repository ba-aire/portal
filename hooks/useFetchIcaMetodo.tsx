"use client";

import { useEffect, useState } from "react";
import { withBasePath } from "@/lib/base-path";
import type { IcaMetodo, Indice } from "@/lib/ica/models";

// Las tablas de cortes cambian con una migración de data, no durante el día:
// una vez pedidas, quedan mientras la página esté abierta.
const cache = new Map<Indice, Promise<IcaMetodo>>();

async function pedir(indice: Indice): Promise<IcaMetodo> {
  const res = await fetch(
    withBasePath(`/api/ica/metodo?${new URLSearchParams({ indice })}`),
  );
  if (!res.ok) {
    const cuerpo = await res.json().catch(() => null);
    throw new Error(cuerpo?.error ?? "Error al obtener el método del índice");
  }
  return (await res.json()) as IcaMetodo;
}

function obtener(indice: Indice): Promise<IcaMetodo> {
  let pedido = cache.get(indice);
  if (!pedido) {
    pedido = pedir(indice);
    cache.set(indice, pedido);
    // Un error no queda guardado: al abrir de nuevo, se vuelve a pedir.
    pedido.catch(() => cache.delete(indice));
  }
  return pedido;
}

/** El método del índice, pedido solo mientras `activo` (el modal abierto). */
export default function useFetchIcaMetodo(indice: Indice, activo: boolean) {
  const [data, setData] = useState<IcaMetodo | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!activo) return;
    let vigente = true;
    setError(null);
    obtener(indice)
      .then((m) => vigente && setData(m))
      .catch((e: unknown) => {
        if (vigente) setError(e instanceof Error ? e.message : String(e));
      });
    // Si cambia el índice antes de que llegue, la respuesta vieja se descarta.
    return () => {
      vigente = false;
    };
  }, [indice, activo]);

  // Lo de otro índice no se muestra mientras llega el pedido.
  const actual = data?.indice === indice ? data : null;
  return { data: actual, error, cargando: activo && !actual && !error };
}
