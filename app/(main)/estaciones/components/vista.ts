"use client";

import { useEffect, useState } from "react";

/**
 * Las tres vistas de la página de una estación (BAIRE-93; desde BAIRE-164 el
 * selector está en el encabezado y cambia la página entera, no solo los
 * analizadores).
 */
export const VISTAS = [
  { valor: "compacta", nombre: "Compacta" },
  { valor: "detallada", nombre: "Detallada" },
  { valor: "frentes", nombre: "Frentes" },
] as const;
export type Vista = (typeof VISTAS)[number]["valor"];
const CLAVE_VISTA = "estaciones.vista";

/** La vista elegida se recuerda en el navegador; sin almacenamiento, compacta. */
export function useVista(): [Vista, (v: Vista) => void] {
  const [vista, setVista] = useState<Vista>("compacta");
  useEffect(() => {
    try {
      const v = localStorage.getItem(CLAVE_VISTA);
      if (VISTAS.some((x) => x.valor === v)) setVista(v as Vista);
    } catch {
      // Navegación privada o almacenamiento bloqueado: queda la de siempre.
    }
  }, []);
  const elegir = (v: Vista) => {
    setVista(v);
    try {
      localStorage.setItem(CLAVE_VISTA, v);
    } catch {
      // Igual cambia en pantalla.
    }
  };
  return [vista, elegir];
}
