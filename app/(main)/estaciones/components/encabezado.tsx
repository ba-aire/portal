"use client";

import { Droplets, Thermometer } from "lucide-react";
import { useEffect, useState } from "react";
import { ESCALA_TITULO } from "@/components/page-header";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { claseFondoEstacion, nombreEstacion } from "@/lib/estaciones";
import type { FullLocationData } from "@/lib/location/models";
import { cn } from "@/lib/utils";
import { formatoValor } from "./graficos";
import { VISTAS, type Vista } from "./vista";

const ROTULO =
  "text-[11px] font-medium uppercase tracking-wide text-muted-foreground";
const VALOR =
  "flex items-center gap-1.5 text-base font-semibold text-primary tabular-nums";

/**
 * Un dato de la cabina, en su tarjeta amarilla de siempre (fondo, borde,
 * sombra y texto de las tarjetas de antes de BAIRE-93: son la identidad de la
 * página): rótulo chico en mayúsculas arriba, valor debajo.
 */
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
    <div className="whitespace-nowrap rounded-xl border border-primary/30 bg-white bg-gradient-to-br from-accent/10 to-accent/20 px-3 py-1 leading-tight text-primary/80 shadow-sm shadow-black/20 transition-all hover:shadow-md">
      <div className="text-[11px] font-medium uppercase tracking-wide">
        {rotulo}
      </div>
      <div className="flex items-center gap-1.5 text-base font-semibold tabular-nums">
        <Icono className="size-4" aria-hidden />
        {/* Sin dato, sin unidad: «s/d» y no «s/d °C». */}
        {valor === "s/d" ? valor : `${valor} ${unidad}`}
      </div>
    </div>
  );
}

const ZONA = "America/Argentina/Buenos_Aires";
const fecha = new Intl.DateTimeFormat("es-AR", {
  weekday: "short",
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: ZONA,
});
const hora = new Intl.DateTimeFormat("es-AR", {
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hour12: false,
  timeZone: ZONA,
});

/**
 * La fecha de hoy como rótulo y la hora con segundos como valor, igual que los
 * datos de la cabina, en hora argentina. Arranca vacía y se llena en el
 * navegador: con la hora en el render del servidor, la hidratación no
 * coincidiría.
 */
function FechaHora() {
  const [ahora, setAhora] = useState<Date | null>(null);
  useEffect(() => {
    setAhora(new Date());
    const id = setInterval(() => setAhora(new Date()), 1000);
    return () => clearInterval(id);
  }, []);
  return (
    <div className="whitespace-nowrap leading-tight">
      <div className={ROTULO}>{ahora ? fecha.format(ahora) : " "}</div>
      <div className={VALOR}>
        <span className="size-[7px] rounded-[2px] bg-[#2f9e78]" aria-hidden />
        {/* Sin aria-live: anunciar cada segundo sería ruido. */}
        <time>{ahora ? hora.format(ahora) : "--:--:--"}</time>
      </div>
    </div>
  );
}

/** Separador vertical entre los grupos; en el teléfono, donde se apilan, no va. */
function Separador() {
  return <div className="hidden h-9 w-px bg-primary/15 sm:block" aria-hidden />;
}

/**
 * El selector de la vista, con su rótulo arriba como los datos de la franja. El
 * rótulo arranca donde arranca el texto del campo (el mismo padding).
 */
function SelectorVista({
  vista,
  onVista,
}: {
  vista: Vista;
  onVista: (v: Vista) => void;
}) {
  return (
    <div className="whitespace-nowrap leading-tight">
      <label htmlFor="vista-estacion" className={cn(ROTULO, "block pl-2.5")}>
        Vista
      </label>
      <Select value={vista} onValueChange={(v) => onVista(v as Vista)}>
        <SelectTrigger
          id="vista-estacion"
          className="mt-0.5 h-7 w-auto gap-2 bg-white px-2.5 text-[13px]"
        >
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {VISTAS.map((v) => (
            <SelectItem key={v.valor} value={v.valor}>
              {v.nombre}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}

/**
 * El encabezado de la página en vivo, en una franja (BAIRE-164): la estación y
 * «En vivo» a la izquierda; a la derecha la cabina, en el amarillo de sus
 * tarjetas de antes, la fecha con el reloj y, al final, el selector de la
 * vista, que cambia la página entera. Sin datos todavía (conectando, error)
 * queda solo el título.
 */
export function EncabezadoEstacion({
  location,
  data,
  vista,
  onVista,
}: {
  location: string;
  data: FullLocationData | null;
  vista: Vista;
  onVista: (v: Vista) => void;
}) {
  return (
    <header className="flex shrink-0 flex-wrap items-center gap-x-5 gap-y-3 border-b border-border pb-3">
      <div className="flex items-center gap-3 self-stretch">
        <div
          className={cn("h-6 w-1 rounded-full", claseFondoEstacion(location))}
        />
        <h1
          className={cn(
            "whitespace-nowrap font-semibold tracking-tight text-primary",
            ESCALA_TITULO,
          )}
        >
          Estación {nombreEstacion(location)}
        </h1>
        {data && (
          <span className="inline-flex items-center gap-1.5 self-end rounded-full bg-emerald-50 px-2 py-0.5 text-[12px] font-medium text-emerald-800">
            <span className="relative flex size-2" aria-hidden>
              <span className="absolute inline-flex size-full animate-ping rounded-full bg-emerald-500 opacity-60 motion-reduce:animate-none" />
              <span className="relative inline-flex size-2 rounded-full bg-emerald-600" />
            </span>
            En vivo
          </span>
        )}
      </div>
      {data && (
        <div className="flex flex-wrap items-center gap-x-5 gap-y-3 sm:ml-auto">
          <div className="flex items-center gap-2">
            <DatoCabina
              rotulo="Temp. cabina"
              icono={Thermometer}
              valor={formatoValor(data.temp_in_mean ?? null, 1)}
              unidad="°C"
            />
            <DatoCabina
              rotulo="Hum. cabina"
              icono={Droplets}
              valor={formatoValor(data.hr_in_mean ?? null, 0)}
              unidad="%"
            />
          </div>
          <Separador />
          <FechaHora />
          <Separador />
          <SelectorVista vista={vista} onVista={onVista} />
        </div>
      )}
    </header>
  );
}
