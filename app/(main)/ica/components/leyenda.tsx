"use client";

import { ChevronDown, ChevronUp } from "lucide-react";
import { useEffect, useId, useState } from "react";
import type { IcaCategoria, Indice } from "@/lib/ica/models";
import { COLOR_SIN_DATO, TRAMOS_AQI } from "@/lib/ica/presentacion";
import { cn } from "@/lib/utils";

function Muestra({
  color,
  punteada = false,
}: {
  color: string;
  punteada?: boolean;
}) {
  return (
    <span
      aria-hidden
      className={cn(
        "inline-block size-3.5 shrink-0 rounded-sm",
        punteada ? "border-2 border-dashed border-gray-500" : "",
      )}
      style={{ backgroundColor: color }}
    />
  );
}

// Si la leyenda queda abierta o cerrada es una comodidad de cada usuario: se
// recuerda en su navegador. Sin almacenamiento (ventana privada, bloqueado),
// arranca abierta y anda igual.
const CLAVE_ABIERTA = "ica:leyenda-abierta";

function leerAbierta(): boolean {
  try {
    return window.localStorage.getItem(CLAVE_ABIERTA) !== "no";
  } catch {
    return true;
  }
}

function guardarAbierta(abierta: boolean) {
  try {
    window.localStorage.setItem(CLAVE_ABIERTA, abierta ? "si" : "no");
  } catch {
    // Sin almacenamiento: la elección vale hasta recargar.
  }
}

/**
 * La escala de colores, flotando sobre el mapa como en el visor de la EEA.
 * Las categorías, sus nombres y sus colores salen de airedb (indice.v_categoria).
 * Se puede ocultar: cerrada queda el título con la tira de colores, para que
 * siga sirviendo de referencia sin tapar el mapa.
 */
export function Leyenda({
  indice,
  categorias,
  className,
}: {
  indice: Indice;
  categorias: IcaCategoria[];
  className?: string;
}) {
  const id = useId();
  // Abierta en el primer render (también en el servidor) y después lo que
  // haya elegido el usuario: así no hay diferencias de hidratación.
  const [abierta, setAbierta] = useState(true);
  useEffect(() => setAbierta(leerAbierta()), []);

  const alternar = () => {
    setAbierta((a) => {
      guardarAbierta(!a);
      return !a;
    });
  };

  return (
    <section
      // Flota sobre el mapa: el popup de una estación la esquiva (map.tsx).
      data-sobre-mapa
      aria-label="Escala del índice"
      className={cn(
        "rounded-lg border border-primary/15 bg-white/95 text-gray-900 shadow-md shadow-black/15",
        abierta ? "p-3" : "px-3 py-2",
        className,
      )}
    >
      <button
        type="button"
        onClick={alternar}
        aria-expanded={abierta}
        aria-controls={id}
        className="flex w-full cursor-pointer items-center gap-2 text-xs font-semibold text-primary"
      >
        <span className="flex-1 text-left">Escala</span>
        {/* Cerrada, la tira de colores: se lee de un vistazo cuál es cada uno. */}
        {!abierta && (
          <span aria-hidden className="flex overflow-hidden rounded-sm">
            {categorias.map((c) => (
              <span
                key={c.categoria}
                className="inline-block h-3 w-4"
                style={{ backgroundColor: c.color_hex ?? COLOR_SIN_DATO }}
              />
            ))}
          </span>
        )}
        {abierta ? (
          <ChevronDown aria-hidden className="size-4" />
        ) : (
          <ChevronUp aria-hidden className="size-4" />
        )}
        <span className="sr-only">
          {abierta ? "Ocultar la escala" : "Mostrar la escala"}
        </span>
      </button>

      <div id={id} hidden={!abierta}>
        <ul className="mt-2 flex flex-col gap-1.5 text-xs sm:text-sm">
          {categorias.map((c) => (
            <li key={c.categoria} className="flex items-center gap-2">
              <Muestra color={c.color_hex ?? COLOR_SIN_DATO} />
              <span className="flex-1">{c.nombre}</span>
              {indice === "EPA" && TRAMOS_AQI[c.categoria] && (
                <span className="pl-2 tabular-nums text-gray-600">
                  {TRAMOS_AQI[c.categoria]}
                </span>
              )}
            </li>
          ))}
          <li className="flex items-center gap-2">
            <Muestra color={COLOR_SIN_DATO} />
            <span>Sin dato</span>
          </li>
        </ul>
        {/* Explica el borde punteado de los marcadores, que de otro modo no se
            entiende. */}
        <p className="mt-2 flex items-center gap-2 border-t border-primary/10 pt-2 text-xs text-gray-600">
          <span
            aria-hidden
            className="inline-block size-3.5 shrink-0 rounded-full border-2 border-dashed border-gray-500"
          />
          Índice incompleto
        </p>
      </div>
    </section>
  );
}
