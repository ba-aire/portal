import Link from "next/link";
import { useId } from "react";
import { textoConcentracion } from "@/lib/inventario/cilindros/presentacion";
import type { CilindroConectado } from "@/lib/location/instrumentos";
import { cn } from "@/lib/utils";
import { TEXTO } from "../escala";
import { TituloSeccion } from "../seccion";
import {
  colorVencimiento,
  gasDelCilindro,
  plazoCilindro,
} from "../vencimiento";

/**
 * Un cilindro de gas patrón, genérico: cuerpo gris, válvula de bronce y el gas en la
 * etiqueta. En dos columnas el alto sigue al de la pantalla, para entrar debajo de la
 * consola sin scroll: 92 px en una notebook de 768 (128 si es uno solo), 160 en un
 * monitor.
 */
function Dibujo({ gas, solo }: { gas: string; solo: boolean }) {
  const id = useId();
  return (
    <svg
      viewBox="0 0 46 132"
      aria-hidden="true"
      className={cn(
        "h-[120px] w-auto shrink-0 drop-shadow-[0_1px_1.5px_rgb(20_49_67/0.35)] mediana:h-40",
        solo
          ? "ancha:h-[clamp(128px,100dvh-760px,160px)]"
          : "ancha:h-[clamp(92px,100dvh-760px,160px)]",
      )}
    >
      <defs>
        <linearGradient id={`${id}-cuerpo`}>
          <stop offset="0" stopColor="#8f979c" />
          <stop offset="0.22" stopColor="#eef1f2" />
          <stop offset="0.55" stopColor="#c6ccd0" />
          <stop offset="1" stopColor="#7d868b" />
        </linearGradient>
        <linearGradient id={`${id}-bronce`}>
          <stop offset="0" stopColor="#8a6a1e" />
          <stop offset="0.35" stopColor="#ecd28a" />
          <stop offset="1" stopColor="#80611a" />
        </linearGradient>
      </defs>
      <rect x="17" y="1" width="12" height="6" rx="1.5" fill="#2f3336" />
      <rect x="20" y="6" width="6" height="14" fill={`url(#${id}-bronce)`} />
      <rect
        x="25"
        y="9"
        width="10"
        height="6"
        rx="1"
        fill={`url(#${id}-bronce)`}
      />
      <path
        d="M17 19h12v5c8 2 15 7 15 16v86a5 5 0 0 1-5 5H7a5 5 0 0 1-5-5V40c0-9 7-14 15-16z"
        fill={`url(#${id}-cuerpo)`}
        stroke="#737c81"
        strokeWidth="0.8"
      />
      <rect
        x="6"
        y="56"
        width="34"
        height="40"
        rx="1.5"
        fill="#fff"
        stroke="#c5cdd2"
        strokeWidth="0.7"
      />
      <rect x="6" y="56" width="34" height="6" rx="1.5" fill="#2f6fd0" />
      {/* 16 de 132: en el alto mínimo son 11 px, como `--fs-lcd-min`. */}
      <text
        x="23"
        y="84.5"
        textAnchor="middle"
        fontSize="16"
        fontWeight="700"
        fill="#143043"
      >
        {gas}
      </text>
    </svg>
  );
}

/**
 * El alto de la sección en dos columnas, para el ancho de la consola (frentes.css):
 * el dibujo más el título y, con dos o tres, los tres renglones de abajo.
 */
export const altoCilindros = (n: number) =>
  n === 0
    ? "0px"
    : n === 1
      ? "calc(clamp(128px, 100dvh - 760px, 160px) + 32px)"
      : "calc(clamp(92px, 100dvh - 760px, 160px) + 86px)";

/** «1 año y 10 meses»: si no entra en un renglón, se corta solo antes de la «y». */
const enDosRenglones = (plazo: string) =>
  plazo
    .split(" y ")
    .map((p) => p.replaceAll(" ", "\u00a0"))
    .join(" y\u00a0");

/**
 * Los cilindros conectados en la cabina, dibujados como los equipos: uno por gas.
 * Cada uno lleva a su ficha. Uno solo va con sus datos al costado.
 */
export function CilindrosConectados({
  cilindros,
}: {
  cilindros: CilindroConectado[];
}) {
  if (!cilindros.length) return null;
  const solo = cilindros.length === 1;
  return (
    <section
      aria-labelledby="cilindros"
      className="flex min-w-0 shrink-0 flex-col gap-3 text-primary"
    >
      <div className="flex items-baseline justify-between gap-3">
        <TituloSeccion id="cilindros" suelto>
          Cilindros conectados
        </TituloSeccion>
        {!solo && (
          <span className={cn("text-tenue", TEXTO.rotulo)}>Vence en</span>
        )}
      </div>
      <ul
        className="grid gap-2"
        style={{
          gridTemplateColumns: `repeat(${Math.min(cilindros.length, 3)}, minmax(0, 1fr))`,
        }}
      >
        {cilindros.map((c) => {
          const gas = gasDelCilindro(c);
          const concentracion = textoConcentracion(c);
          const plazo = plazoCilindro(c);
          const falta = c.dias_para_vencer > 0;
          return (
            <li key={c.cilindro_id} className="min-w-0">
              <Link
                href={`/inventario/cilindros/${c.cilindro_id}`}
                prefetch={false}
                title="Ver la ficha del cilindro"
                aria-label={`Cilindro de ${gas}, ${concentracion}, ${
                  falta
                    ? `vence en ${plazo}`
                    : c.dias_para_vencer === 0
                      ? "vence hoy"
                      : "vencido"
                }. Ver la ficha`}
                className={cn(
                  "flex rounded-md leading-tight outline-offset-4 hover:outline-2 hover:outline-primary focus-visible:outline-2 focus-visible:outline-primary",
                  solo
                    ? "w-fit items-center gap-4 pr-2"
                    : "flex-col items-center text-center",
                )}
              >
                <Dibujo gas={gas} solo={solo} />
                <span
                  className={cn("flex flex-col", solo ? "gap-1" : "mt-1.5")}
                >
                  <b
                    className={cn(
                      "whitespace-nowrap font-semibold",
                      solo ? TEXTO.dato : TEXTO.rotulo,
                    )}
                  >
                    {solo ? `${gas} · ${concentracion}` : concentracion}
                  </b>
                  {solo && falta && (
                    <span className={cn("text-tenue", TEXTO.rotulo)}>
                      Vence en
                    </span>
                  )}
                  <span
                    className={cn(
                      "tabular-nums",
                      solo ? TEXTO.rotulo : TEXTO.chico,
                      colorVencimiento(c),
                    )}
                  >
                    {solo && c.dias_para_vencer === 0
                      ? "Vence hoy"
                      : enDosRenglones(plazo)}
                  </span>
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
