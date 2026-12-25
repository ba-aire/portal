"use client";

import { useEffect, useState } from "react";
import { ESCALA_BAJADA, ESCALA_TITULO } from "@/components/page-header";
import { nombreEstacion } from "@/lib/estaciones";
import { cn } from "@/lib/utils";
import { TEXTO } from "./escala";
import { fechaLarga, horaMinuto, horaSegundos } from "./formato";
import { Segmentos } from "./seccion";
import { VISTAS, type Vista } from "./vista";

/**
 * Si lo que se ve es de ahora: «En vivo» mientras llegan lecturas (cada 5 s) o,
 * si se cortó la conexión, de qué hora son las que quedaron en pantalla.
 */
function EnVivo({ cortado, recibido }: { cortado: boolean; recibido: number }) {
  return (
    <span
      role="status"
      title={
        cortado
          ? "La página vuelve a conectarse sola"
          : "Las lecturas se actualizan solas cada 5 segundos"
      }
      className={cn(
        "inline-flex items-center gap-1.5 whitespace-nowrap rounded-md border px-2.5 py-0.5 font-semibold leading-tight",
        TEXTO.chico,
        cortado
          ? "border-amber-700/30 bg-amber-50 text-amber-900"
          : "border-emerald-700/30 bg-emerald-50 text-emerald-800",
      )}
    >
      <span
        aria-hidden
        className={cn(
          "size-2 rounded-full",
          cortado
            ? "bg-[#c98500]"
            : "animate-pulse bg-[#0a8f6c] motion-reduce:animate-none",
        )}
      />
      {cortado
        ? `Sin conexión · datos de las ${horaMinuto(recibido)}`
        : "En vivo"}
    </span>
  );
}

/**
 * La fecha y la hora, con segundos, en hora argentina. Arranca vacía y se llena
 * en el navegador: con la hora en el render del servidor, la hidratación no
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
    <div className="whitespace-nowrap leading-tight tabular-nums mediana:text-right">
      <div className={cn("uppercase tracking-wide text-tenue", TEXTO.eje)}>
        {ahora ? fechaLarga(ahora) : " "}
      </div>
      {/* Sin aria-live: anunciar cada segundo sería ruido. */}
      <time className="text-base font-bold text-primary">
        {ahora ? horaSegundos(ahora) : "--:--:--"}
      </time>
    </div>
  );
}

/**
 * El encabezado de la página: la estación, si está en vivo y de qué zona es; a
 * la derecha, el reloj y la vista. Antes de la primera lectura no hay nada que
 * mostrar: queda el título.
 */
export function EncabezadoEstacion({
  location,
  zona,
  recibido,
  cortado,
  vista,
  onVista,
}: {
  location: string;
  zona: string;
  /** Cuándo llegó la última lectura (ms); null antes de la primera. */
  recibido: number | null;
  cortado: boolean;
  vista: Vista;
  onVista: (v: Vista) => void;
}) {
  return (
    // Abajo, la firma de la app: una línea celeste con un tramo amarillo, el único
    // de la página, porque se parece al ámbar de una calibración.
    <header className="relative flex shrink-0 flex-wrap items-center gap-x-5 gap-y-3 pb-3.5 before:absolute before:inset-x-0 before:bottom-0 before:h-0.5 before:rounded-full before:bg-secondary after:absolute after:bottom-0 after:left-0 after:h-1 after:w-16 after:rounded-full after:bg-accent">
      <div className="flex min-w-0 flex-col gap-1">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <h1
            className={cn(
              "font-bold uppercase tracking-wider text-primary",
              ESCALA_TITULO,
            )}
          >
            Estación {nombreEstacion(location)}
          </h1>
          {recibido != null && <EnVivo cortado={cortado} recibido={recibido} />}
        </div>
        {zona && (
          <p className={cn("font-semibold text-primary/70", ESCALA_BAJADA)}>
            {zona}
          </p>
        )}
      </div>
      {recibido != null && (
        <div className="flex w-full items-center justify-between gap-5 mediana:ml-auto mediana:w-auto">
          <FechaHora />
          <Segmentos
            rotulo="Vista"
            opciones={VISTAS}
            valor={vista}
            onValor={onVista}
          />
        </div>
      )}
    </header>
  );
}
