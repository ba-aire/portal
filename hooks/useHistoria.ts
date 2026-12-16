"use client";

import { useEffect, useState } from "react";
import { withBasePath } from "@/lib/base-path";
import type { Historia } from "@/lib/location/historia";

/** Cada cuánto se vuelve a pedir: la barra y la curva avanzan de a un minuto. */
const REFRESCO_MS = 60_000;

/**
 * La historia reciente de una estación (lib/location/historia.ts). Si falla,
 * se queda con la última que llegó (o null): la página sigue con los valores
 * en vivo, solo sin curva ni barra. Con `location` null no pide nada: solo
 * la vista Detallada la usa.
 */
export default function useHistoria(location: string | null): Historia | null {
  const [historia, setHistoria] = useState<Historia | null>(null);
  useEffect(() => {
    if (!location) return;
    let vivo = true;
    const control = new AbortController();
    const pedir = async () => {
      try {
        const r = await fetch(withBasePath(`/api/${location}/historia`), {
          signal: control.signal,
          cache: "no-store",
        });
        if (!r.ok) return;
        const h = (await r.json()) as Historia;
        if (vivo) setHistoria(h);
      } catch {
        // Abortado o sin red: se reintenta en el próximo ciclo.
      }
    };
    pedir();
    const id = setInterval(pedir, REFRESCO_MS);
    return () => {
      vivo = false;
      control.abort();
      clearInterval(id);
    };
  }, [location]);
  return historia;
}
