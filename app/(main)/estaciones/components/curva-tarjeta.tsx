"use client";

import { useEffect, useRef, useState } from "react";
import type { EstadoMinuto } from "@/lib/location/historia";
import { cn } from "@/lib/utils";
import { TEXTO } from "./escala";
import { formatoValor, trazo } from "./graficos";
import { soloEn } from "./serie";

/*
 * La curva de una tarjeta de la Compacta (2026-12-21): los últimos minutos de
 * la lectura, con su eje de valores a la izquierda desde 0, en el color del
 * estado OK y los tramos en calibración o alarma en el suyo. Cuántos minutos
 * dependen del ancho: 60 si entran, si no 30, si no 20 (`minutosQueEntran`).
 * El BAM va por hora: sus últimas 24.
 */

/** Un minuto necesita al menos 3 px de ancho para que la curva se lea. */
export const PX_POR_MINUTO = 3;

/** 60, 30 o 20 minutos: los que entran en `ancho` px a `PX_POR_MINUTO`. */
export function minutosQueEntran(ancho: number): 60 | 30 | 20 {
  if (ancho >= 60 * PX_POR_MINUTO) return 60;
  if (ancho >= 30 * PX_POR_MINUTO) return 30;
  return 20;
}

/**
 * El tope del eje: el primer número «redondo» (1, 2, 2,5 o 5 por una potencia
 * de 10) que no queda debajo de `max`. Así las marcas dicen 0, 20 y 40, no 0,
 * 17,3 y 34,6.
 */
export function topeRedondo(max: number): number {
  if (!(max > 0)) return 1;
  const base = 10 ** Math.floor(Math.log10(max));
  for (const f of [1, 2, 2.5, 5, 10]) {
    const tope = f * base;
    if (tope >= max * (1 - 1e-9)) return tope;
  }
  return 10 * base;
}

/** «0», «0,5», «20», «2,5»: sin ceros de más. */
export function textoMarca(v: number): string {
  return v.toLocaleString("es-AR", {
    maximumFractionDigits: 3,
    useGrouping: false,
  });
}

/** El tamaño de un elemento, cada vez que cambia. */
function useTamano<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [tamano, setTamano] = useState({ ancho: 0, alto: 0 });
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const medir = () => {
      const r = el.getBoundingClientRect();
      setTamano((t) =>
        t.ancho === Math.round(r.width) && t.alto === Math.round(r.height)
          ? t
          : { ancho: Math.round(r.width), alto: Math.round(r.height) },
      );
    };
    const observador = new ResizeObserver(medir);
    observador.observe(el);
    medir();
    return () => observador.disconnect();
  }, []);
  return [ref, tamano] as const;
}

const EJE = "rgb(255 255 255 / 0.45)";

export function CurvaTarjeta({
  valores,
  marcas,
  horaria,
  decimales,
  unidad,
  colores,
  aviso,
}: {
  /** Del punto más viejo al actual: 60 minutos, o 24 horas el BAM. */
  valores: Array<number | null>;
  marcas: EstadoMinuto[];
  horaria: boolean;
  decimales: number;
  unidad: string;
  /** El color de la curva y el de sus tramos en calibración y en alarma. */
  colores: { ok: string; calibracion: string; alarma: string };
  /** En lugar de la curva, centrado: «Sin lectura hace N min». */
  aviso?: string;
}) {
  const [ref, { ancho, alto }] = useTamano<HTMLDivElement>();
  const n = horaria ? valores.length : minutosQueEntran(ancho);
  const v = valores.slice(-n);
  const m = marcas.slice(-n);
  const hay = v.filter((x): x is number => x != null);
  const piso = Math.min(0, ...hay);
  const tope = topeRedondo(Math.max(0, ...hay));
  const escala = { min: piso < 0 ? -topeRedondo(-piso) : 0, max: tope };
  // Tres marcas si hay alto para tres números sin que se toquen; si no, dos.
  const marcasEje =
    alto >= 56
      ? [escala.max, (escala.max + escala.min) / 2, escala.min]
      : [escala.max, escala.min];
  const periodo = horaria ? "Últimas 24 horas" : `Últimos ${n} minutos`;
  const resumen = aviso
    ? `${periodo}: ${aviso.toLowerCase()}.`
    : hay.length
      ? `${periodo}: máximo ${formatoValor(Math.max(...hay), decimales)}, mínimo ${formatoValor(Math.min(...hay), decimales)} ${unidad}.`
      : `${periodo}: sin lecturas.`;
  const W = Math.max(ancho, 1);
  const H = Math.max(alto, 1);
  return (
    <div className="flex min-h-0 flex-1 gap-1" role="img" aria-label={resumen}>
      {/* Los números del eje, del tope al piso, alineados a la derecha. */}
      <div
        aria-hidden="true"
        className={cn(
          "flex shrink-0 flex-col justify-between text-right leading-none tabular-nums text-white/60",
          TEXTO.eje,
          // Medio renglón arriba y abajo: cada número centrado en su línea.
          "-my-[0.5em]",
        )}
      >
        {!aviso && marcasEje.map((x) => <span key={x}>{textoMarca(x)}</span>)}
      </div>
      <div ref={ref} className="relative min-h-0 min-w-0 flex-1">
        {/* El BAM va en otra escala de tiempo que el resto: se dice. */}
        {horaria && !aviso && (
          <span
            aria-hidden="true"
            className={cn(
              "absolute -top-[0.5em] left-1.5 leading-none text-white/60",
              TEXTO.eje,
            )}
          >
            24 h
          </span>
        )}
        {aviso ? (
          <p
            className={cn(
              "absolute inset-0 flex items-center justify-center text-center font-semibold text-white/70",
              TEXTO.estado,
            )}
          >
            {aviso}
          </p>
        ) : (
          ancho > 0 && (
            <svg
              width={W}
              height={H}
              viewBox={`0 0 ${W} ${H}`}
              className="absolute inset-0 overflow-visible"
              aria-hidden="true"
            >
              <path
                d={trazo(v, W, H, escala).linea}
                fill="none"
                stroke={colores.ok}
                strokeWidth={1.75}
                strokeLinejoin="round"
                strokeLinecap="round"
              />
              {(["calibracion", "alarma"] as const).map((estado) => (
                <path
                  key={estado}
                  d={trazo(soloEn(v, m, estado), W, H, escala).linea}
                  fill="none"
                  stroke={colores[estado]}
                  strokeWidth={2}
                  strokeLinejoin="round"
                  strokeLinecap="round"
                />
              ))}
              {/* Los ejes: el de valores y el de tiempo. */}
              <path
                d={`M0.5 0 L0.5 ${H - 0.5} L${W} ${H - 0.5}`}
                fill="none"
                stroke={EJE}
                strokeWidth={1}
              />
            </svg>
          )
        )}
      </div>
    </div>
  );
}
