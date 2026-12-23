"use client";

import { useEffect, useSyncExternalStore } from "react";
import { withBasePath } from "@/lib/base-path";
import type { Estacion } from "@/lib/estaciones";
import type { Avisos, AvisosEstacion } from "@/lib/location/avisos";
import {
  leerAvisos,
  publicarAvisos,
  recibirAvisos,
  sinAvisos,
  soltarAvisos,
  suscribirAvisos,
} from "@/lib/location/avisos-en-vivo";

const REFRESCO_MS = 60_000;

/**
 * Los avisos de las estaciones para el menú. Si falla no se muestra ninguno: un
 * número viejo diría que hay una alarma que quizá ya no está. Los de la estación
 * abierta los pone su página (`usePublicarAvisos`).
 */
export default function useAvisos(): Avisos {
  const avisos = useSyncExternalStore(suscribirAvisos, leerAvisos, sinAvisos);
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
      if (vivo) recibirAvisos(nuevo);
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

/**
 * La página de una estación le pasa al menú sus avisos, contados con la lectura que
 * tiene en pantalla: así cambian juntos. Null si no los sabe (todavía no llegó nada,
 * se cortó la conexión o no se leyó el inventario): vale la consulta.
 */
export function usePublicarAvisos(
  estacion: Estacion,
  propio: AvisosEstacion | null,
): void {
  const alarma = propio?.alarma;
  const sinLectura = propio?.sinLectura;
  useEffect(() => {
    if (alarma === undefined || sinLectura === undefined) return;
    publicarAvisos(estacion, { alarma, sinLectura });
    return soltarAvisos;
  }, [estacion, alarma, sinLectura]);
}
