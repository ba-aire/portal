"use client";

import type { CSSProperties } from "react";
import { ConSubindices } from "@/components/con-subindices";
import type { TarjetaAnalizador } from "@/lib/location/frentes";
import { NOMBRE } from "./compacta";
import { TarjetaFrente } from "./frentes/frente-analizador";

/*
 * La vista Frentes (BAIRE-164): desde md, dos racks de grafito con rieles,
 * los frentes montados uno debajo del otro como en la cabina (la maqueta B
 * del 2026-12-16, elegida ese mismo día después de probar la grilla). Cada
 * rack tiene un número fijo de lugares, tres para la estación completa, y los
 * que sobran llevan una tapa ciega: el frente tiene siempre el mismo tamaño y
 * una estación con un solo analizador no muestra un frente enorme. En el
 * teléfono, una columna de frentes con el contaminante debajo, sin racks.
 */

/**
 * Cómo se reparten los frentes en los dos racks: la mitad (redondeando hacia
 * arriba) en el primero, y cada rack con al menos tres lugares.
 */
export function repartoRacks(n: number): {
  lugares: number;
  racks: [number, number];
} {
  const primero = Math.ceil(n / 2);
  return { lugares: Math.max(3, primero), racks: [primero, n - primero] };
}

/** El riel con sus agujeros, a cada lado del rack. */
const RIEL: CSSProperties = {
  backgroundImage:
    "radial-gradient(circle at 50% 50%, #12171b 0 2.2px, transparent 2.6px), linear-gradient(to right, #8b939a, #c5cbd0 40%, #9aa2a8)",
  backgroundSize: "100% 14px, 100% 100%",
};

/**
 * El tamaño del frente (480×200) dentro de su lugar: desde lg el lugar mide
 * su alto (`container-type: size`) y el frente toma el ancho que entra sin
 * deformarse; antes, todo el ancho del rack.
 */
const ANCHO_FRENTE = "w-full lg:w-[min(100cqw,calc(100cqh_*_2.4))]";

/** Un lugar vacío del rack: una tapa ciega del tamaño de un frente. */
function TapaCiega() {
  return (
    <div className="hidden min-h-0 md:block lg:[container-type:size]">
      <div className="flex h-full items-center justify-center">
        <div
          className={`${ANCHO_FRENTE} flex aspect-[12/5] items-center justify-between rounded-[3px] border border-white/5 bg-gradient-to-b from-[#252c31] to-[#1c2226] px-[3%]`}
        >
          <span className="size-2 rounded-full bg-[#0f1316] shadow-[inset_0_1px_1px_rgb(255_255_255/0.08)]" />
          <span className="size-2 rounded-full bg-[#0f1316] shadow-[inset_0_1px_1px_rgb(255_255_255/0.08)]" />
        </div>
      </div>
    </div>
  );
}

function Lugar({ t }: { t: TarjetaAnalizador }) {
  return (
    <div className="min-h-0 lg:[container-type:size]">
      <div className="flex flex-col items-center justify-center gap-2 lg:h-full">
        <div className={ANCHO_FRENTE}>
          <TarjetaFrente t={t} soloFrente />
        </div>
        {/* En el teléfono, sin rack, el contaminante debajo del frente. */}
        <span
          aria-hidden="true"
          className="text-[12px] font-medium uppercase tracking-wide text-muted-foreground md:hidden"
        >
          <ConSubindices texto={t.lecturas[t.lecturas.length - 1].parametro} />{" "}
          · {NOMBRE[t.measurement]}
        </span>
      </div>
    </div>
  );
}

/**
 * El ancho de cada rack desde lg: el de un frente (480×200, 2,4 veces su
 * alto) más los rieles y los márgenes del rack, para que el rack no sea más
 * ancho que los equipos. El alto de un lugar sale del alto de la sección
 * (`cqh` de la grilla, que mide su tamaño) menos los márgenes y las
 * separaciones del rack, repartido entre sus lugares. Si la pantalla es
 * angosta, manda el ancho: dos racks y su separación entran en la sección.
 * Lo que sobra a los costados queda afuera, con los racks centrados.
 */
export function anchoRack(lugares: number): string {
  // Vertical: p-2 del rack (8 + 8) y py-1.5 de adentro (6 + 6), y gap-1.5
  // (6 px) entre lugares. Horizontal: p-2 (8 + 8), dos rieles de 14 px y px-2
  // de adentro (8 + 8).
  const vertical = 28 + (lugares - 1) * 6;
  return `min(calc((100cqh - ${vertical}px) / ${lugares} * 2.4 + 60px), calc((100cqw - 1.5rem) / 2))`;
}

function Rack({
  tarjetas,
  lugares,
}: {
  tarjetas: TarjetaAnalizador[];
  lugares: number;
}) {
  const vacios = lugares - tarjetas.length;
  return (
    <div className="flex min-h-0 md:rounded-lg md:bg-gradient-to-b lg:h-full lg:w-(--ancho-rack) lg:flex-none md:from-[#2b3238] md:to-[#1d2328] md:p-2 md:shadow-[0_2px_8px_rgb(0_0_0/0.35)]">
      <div className="hidden w-3.5 shrink-0 rounded-sm md:block" style={RIEL} />
      <div
        className="grid min-w-0 flex-1 grid-cols-1 gap-6 md:gap-1.5 md:bg-[#151a1e] md:px-2 md:py-1.5 lg:grid-rows-[repeat(var(--lugares),minmax(0,1fr))]"
        style={{ "--lugares": lugares } as CSSProperties}
      >
        {tarjetas.map((t) => (
          <Lugar key={t.measurement} t={t} />
        ))}
        {Array.from({ length: vacios }, (_, i) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: las tapas no tienen identidad.
          <TapaCiega key={i} />
        ))}
      </div>
      <div className="hidden w-3.5 shrink-0 rounded-sm md:block" style={RIEL} />
    </div>
  );
}

export function GrillaFrentes({ tarjetas }: { tarjetas: TarjetaAnalizador[] }) {
  const {
    lugares,
    racks: [primero],
  } = repartoRacks(tarjetas.length);
  return (
    <div
      className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:flex lg:min-h-0 lg:flex-1 lg:justify-center lg:[container-type:size]"
      style={{ "--ancho-rack": anchoRack(lugares) } as CSSProperties}
    >
      <Rack tarjetas={tarjetas.slice(0, primero)} lugares={lugares} />
      <Rack tarjetas={tarjetas.slice(primero)} lugares={lugares} />
    </div>
  );
}
