"use client";

import type { CSSProperties } from "react";
import { ConSubindices } from "@/components/con-subindices";
import type { TarjetaAnalizador } from "@/lib/location/frentes";
import { cn } from "@/lib/utils";
import { NOMBRE } from "./compacta";
import { TarjetaFrente } from "./frentes/frente-analizador";

/*
 * La vista Frentes (BAIRE-164, elegida sobre maquetas el 2026-12-16): el
 * frente de cada analizador en una grilla que llena el alto de la sección,
 * con el contaminante debajo. Desde lg cada celda mide su alto
 * (`container-type: size`) y el frente (480×200) toma el ancho que entra en
 * él sin deformarse: con la pantalla apaisada lo que limita es el ancho de la
 * columna, y sobra aire arriba y abajo.
 */

/**
 * Columnas desde lg. En una pantalla apaisada el frente queda limitado por el
 * ancho de su columna: con tres equipos, dos columnas (y el tercero centrado
 * debajo) dan frentes más grandes que tres en fila. Con cinco o más, tres.
 */
export function columnasFrentes(n: number): number {
  if (n <= 1) return 1;
  if (n <= 4) return 2;
  return 3;
}

export function GrillaFrentes({ tarjetas }: { tarjetas: TarjetaAnalizador[] }) {
  const columnas = columnasFrentes(tarjetas.length);
  const filas = Math.ceil(tarjetas.length / columnas);
  // Desde lg, flex con salto de línea y no grid: la última fila, si queda
  // incompleta, va centrada. Cada celda toma su parte del ancho y del alto.
  return (
    <div
      className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:flex lg:min-h-0 lg:flex-1 lg:flex-wrap lg:justify-center lg:gap-x-6 lg:gap-y-4"
      style={
        {
          "--ancho-celda": `calc((100% - ${columnas - 1} * 1.5rem) / ${columnas})`,
          "--alto-celda": `calc((100% - ${filas - 1} * 1rem) / ${filas})`,
        } as CSSProperties
      }
    >
      {tarjetas.map((t) => (
        <div
          key={t.measurement}
          className="lg:h-(--alto-celda) lg:w-(--ancho-celda) lg:[container-type:size]"
        >
          <div className="flex flex-col items-center justify-center gap-2 lg:h-full">
            {/* 28 px: el rótulo y su separación. */}
            <div className="w-full lg:w-[min(100cqw,calc((100cqh_-_28px)_*_2.4))]">
              <TarjetaFrente t={t} soloFrente />
            </div>
            <span
              aria-hidden="true"
              className={cn(
                "text-[12px] font-medium uppercase tracking-wide text-muted-foreground",
              )}
            >
              <ConSubindices
                texto={t.lecturas[t.lecturas.length - 1].parametro}
              />{" "}
              · {NOMBRE[t.measurement]}
            </span>
          </div>
        </div>
      ))}
    </div>
  );
}
