"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { withBasePath } from "@/lib/base-path";

/** El aviso de un 401. `ErrorLectura` lo reconoce y ofrece ingresar. */
export const SESION_VENCIDA = "Tu sesión venció.";

/** Los dos eventos de «volver» llegan juntos: el segundo no pide de nuevo. */
const MISMA_VUELTA_MS = 1000;

/** Lee un JSON de la API del portal; si no se puede, el error dice por qué. */
export async function leer<T>(url: string): Promise<T> {
  let res: Response;
  try {
    res = await fetch(withBasePath(url), { cache: "no-store" });
  } catch {
    // El mensaje del navegador («Failed to fetch») está en inglés y no dice nada.
    throw new Error("No se pudo conectar con el portal.");
  }
  const cuerpo = await res.json().catch(() => null);
  if (res.status === 401) throw new Error(SESION_VENCIDA);
  if (!res.ok) throw new Error(cuerpo?.error ?? "No se pudo leer la lista.");
  return cuerpo as T;
}

// Con algo abierto encima (un diálogo, un calendario, las opciones de un select)
// no se recarga: los datos de un formulario no cambian mientras se lo completa.
// Elegir un archivo también saca y devuelve el foco a la ventana.
const ABIERTO = '[role="dialog"], [role="alertdialog"], [role="listbox"]';

/**
 * Los datos de una pantalla que cambian solo cuando alguien registra algo
 * (inventario, mantenimiento, cargas, revisiones). Se leen al entrar, cuando
 * cambia `pedido` (un filtro, otra ficha), después de cada escritura (`recargar`)
 * y al volver a la pestaña o a la ventana, que es cuando pueden haber quedado
 * viejos. No hay botón de actualizar ni consulta por intervalo (BAIRE-186).
 *
 * `pedido` va con `useCallback`. Lo que ya está en pantalla queda hasta que llega
 * lo nuevo, también si la lectura falla. `cargando` es solo para lo que el usuario
 * espera: al entrar, al cambiar el pedido y al reintentar.
 */
export function useLectura<T>(pedido: () => Promise<T>) {
  const [datos, setDatos] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [cargando, setCargando] = useState(true);
  // Vale la última lectura pedida: la respuesta de una anterior (el filtro de
  // antes, o una previa a lo que se acaba de registrar) se descarta.
  const turno = useRef(0);
  const ultima = useRef(0);

  const recargar = useCallback(async () => {
    turno.current += 1;
    const propio = turno.current;
    ultima.current = Date.now();
    try {
      const nuevos = await pedido();
      if (propio !== turno.current) return;
      setDatos(nuevos);
      setError(null);
    } catch (e) {
      if (propio !== turno.current) return;
      setError(e instanceof Error ? e.message : "Error inesperado");
    }
    setCargando(false);
  }, [pedido]);

  const reintentar = useCallback(() => {
    setCargando(true);
    recargar();
  }, [recargar]);

  useEffect(() => {
    reintentar();
    const alVolver = () => {
      if (document.hidden || document.querySelector(ABIERTO)) return;
      if (Date.now() - ultima.current < MISMA_VUELTA_MS) return;
      recargar();
    };
    window.addEventListener("focus", alVolver);
    document.addEventListener("visibilitychange", alVolver);
    return () => {
      turno.current += 1;
      window.removeEventListener("focus", alVolver);
      document.removeEventListener("visibilitychange", alVolver);
    };
  }, [recargar, reintentar]);

  return { datos, error, cargando, recargar, reintentar };
}
