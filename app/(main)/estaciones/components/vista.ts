"use client";

import { useEffect, useState } from "react";

/**
 * Las dos vistas de la página de una estación. Lecturas: una tarjeta por valor
 * y un gráfico. Frentes: los equipos como se ven en la cabina.
 */
export const VISTAS = [
  { valor: "lecturas", nombre: "Lecturas" },
  { valor: "frentes", nombre: "Frentes" },
] as const;
export type Vista = (typeof VISTAS)[number]["valor"];
const CLAVE_VISTA = "estaciones.vista";

/**
 * La vista elegida se recuerda en el navegador. Sin almacenamiento, o con una
 * que ya no existe (Compacta, Detallada), Lecturas.
 */
export function useVista(): [Vista, (v: Vista) => void] {
  const [vista, setVista] = useState<Vista>("lecturas");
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
