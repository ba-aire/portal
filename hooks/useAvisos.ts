"use client";

import { useEffect, useState } from "react";
import { withBasePath } from "@/lib/base-path";
import type { Avisos } from "@/lib/location/avisos";

const REFRESCO_MS = 60_000;

/**
 * Los avisos de las estaciones para el menú. Si falla no se muestra ninguno: un
 * número viejo diría que hay una alarma que quizá ya no está.
 */
export default function useAvisos(): Avisos {
  const [avisos, setAvisos] = useState<Avisos>({});
  useEffect(() => {
    let vivo = true;
    const pedir = async () => {
      // Una pestaña que nadie mira no consulta; al volver, pide enseguida.
      if (document.hidden) return;
      let nuevo: Avisos = {};
      try {
        const r = await fetch(withBasePath("/api/estaciones/avisos"), {
          cache: "no-store",
        });
        if (r.ok) nuevo = (await r.json()) as Avisos;
      } catch {
        // Sin red: se reintenta en el próximo ciclo.
      }
      if (vivo) setAvisos(nuevo);
    };
    pedir();
    const id = setInterval(pedir, REFRESCO_MS);
    document.addEventListener("visibilitychange", pedir);
    return () => {
      vivo = false;
      clearInterval(id);
      document.removeEventListener("visibilitychange", pedir);
    };
  }, []);
  return avisos;
}
