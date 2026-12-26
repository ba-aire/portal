"use client";

import { useEffect, useRef, useState } from "react";

/** El tamaño de un elemento en px enteros, al día con un ResizeObserver. */
export default function useTamano<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [tamano, setTamano] = useState({ ancho: 0, alto: 0 });
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const medir = () => {
      const r = el.getBoundingClientRect();
      const ancho = Math.round(r.width);
      const alto = Math.round(r.height);
      setTamano((t) =>
        t.ancho === ancho && t.alto === alto ? t : { ancho, alto },
      );
    };
    const observador = new ResizeObserver(medir);
    observador.observe(el);
    medir();
    return () => observador.disconnect();
  }, []);
  return [ref, tamano] as const;
}
