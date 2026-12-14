"use client";

import { Droplets, Thermometer } from "lucide-react";
import { ESCALA_TITULO } from "@/components/page-header";
import { claseFondoEstacion, nombreEstacion } from "@/lib/estaciones";
import type { FullLocationData } from "@/lib/location/models";
import { cn } from "@/lib/utils";
import { Reloj } from "./consola/actualizacion";
import { formatoValor } from "./consola/graficos";
import "./consola/consola.css";

/** Un dato de la cabina: rótulo chico en mayúsculas arriba, valor debajo. */
function DatoCabina({
  rotulo,
  icono: Icono,
  valor,
  unidad,
}: {
  rotulo: string;
  icono: typeof Thermometer;
  valor: string;
  unidad: string;
}) {
  return (
    <div className="leading-tight">
      <div className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
        {rotulo}
      </div>
      <div className="flex items-center gap-1.5 text-base font-semibold text-primary tabular-nums">
        <Icono className="size-4 text-primary/70" aria-hidden />
        {/* Sin dato, sin unidad: «s/d» y no «s/d °C». */}
        {valor === "s/d" ? valor : `${valor} ${unidad}`}
      </div>
    </div>
  );
}

/**
 * Separador vertical entre los grupos; en el teléfono, donde se apilan, no va.
 * El primero (entre el título y la cabina) aparece desde `xl`: más angosto, los
 * datos bajan a una segunda fila y quedaba suelto al empezarla.
 */
function Separador({ desde = "sm" }: { desde?: "sm" | "xl" }) {
  return (
    <div
      className={cn(
        "hidden h-9 w-px bg-primary/15",
        desde === "sm" ? "sm:block" : "xl:block",
      )}
      aria-hidden
    />
  );
}

/**
 * El encabezado de la página en vivo: el nombre de la estación a la izquierda y,
 * a la derecha, las condiciones de la cabina y la fecha con el reloj, entre
 * separadores verticales, todo en una franja sobre la línea de la página
 * (2026-12-14, la «C» sin tarjeta; eran dos tarjetas debajo del título). Sin
 * datos todavía (conectando, error) queda solo el título.
 */
export function EncabezadoEstacion({
  location,
  data,
}: {
  location: string;
  data: FullLocationData | null;
}) {
  return (
    <header className="flex flex-wrap items-center gap-x-5 gap-y-3 border-b border-primary/30 pb-4">
      <div className="flex items-center gap-3">
        <div
          className={cn("h-6 w-1 rounded-full", claseFondoEstacion(location))}
        />
        <h1
          className={cn(
            "font-bold uppercase tracking-wider text-primary",
            ESCALA_TITULO,
          )}
        >
          Estación {nombreEstacion(location)}
        </h1>
      </div>
      {data && (
        <div className="flex flex-wrap items-center gap-x-5 gap-y-3 sm:ml-auto">
          <Separador desde="xl" />
          <DatoCabina
            rotulo="Temp. de cabina"
            icono={Thermometer}
            valor={formatoValor(data.temp_in_mean ?? null, 1)}
            unidad="°C"
          />
          <DatoCabina
            rotulo="Hum. de cabina"
            icono={Droplets}
            valor={formatoValor(data.hr_in_mean ?? null, 0)}
            unidad="%"
          />
          <Separador />
          <Reloj />
        </div>
      )}
    </header>
  );
}
