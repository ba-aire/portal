"use client";

import { useEffect, useState } from "react";
import { withBasePath } from "@/lib/base-path";
import type { Dias } from "@/lib/location/dias";
import type { Historia } from "@/lib/location/historia";

/**
 * Pide un JSON y lo vuelve a pedir cada tanto. Si falla, se queda con el último
 * que llegó (o null): la página sigue con los valores en vivo, solo sin curvas.
 */
function useConsulta<T>(ruta: string, cada: number): T | null {
  const [datos, setDatos] = useState<T | null>(null);
  useEffect(() => {
    let vivo = true;
    const control = new AbortController();
    const pedir = async () => {
      try {
        const r = await fetch(withBasePath(ruta), {
          signal: control.signal,
          cache: "no-store",
        });
        if (!r.ok) return;
        const d = (await r.json()) as T;
        if (vivo) setDatos(d);
      } catch {
        // Abortado o sin red: se reintenta en el próximo ciclo.
      }
    };
    pedir();
    const id = setInterval(pedir, cada);
    return () => {
      vivo = false;
      control.abort();
      clearInterval(id);
    };
  }, [ruta, cada]);
  return datos;
}

/** La última hora y los 7 días (lib/location/historia.ts): avanzan por minuto. */
export default function useHistoria(location: string): Historia | null {
  return useConsulta<Historia>(`/api/${location}/historia`, 60_000);
}

/** Los 14 días y los límites (lib/location/dias.ts): cambian una vez por día. */
export function useDias(location: string): Dias | null {
  return useConsulta<Dias>(`/api/${location}/dias`, 600_000);
}
