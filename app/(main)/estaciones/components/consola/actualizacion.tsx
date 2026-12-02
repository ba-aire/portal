"use client";

import { useEffect, useState } from "react";

/** Cada cuánto manda el SSE una lectura nueva (app/api/[location]/route.ts). */
const PERIODO_S = 5;

const fecha = new Intl.DateTimeFormat("es-AR", {
  weekday: "long",
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: "America/Argentina/Buenos_Aires",
});
const hora = new Intl.DateTimeFormat("es-AR", {
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
  timeZone: "America/Argentina/Buenos_Aires",
});

/**
 * La fecha de hoy, la hora de la última lectura y cuántos segundos faltan para
 * la próxima. La cuenta vuelve a 5 cada vez que llega un mensaje del SSE
 * (`recibido` cambia); si llega a 0 y no llegó nada, dice "actualizando".
 */
export function Actualizacion({
  recibido,
  ultima,
}: {
  /** Cambia con cada mensaje del SSE: el objeto de datos sirve. */
  recibido: unknown;
  /** Instante de la lectura más reciente, o null. */
  ultima: string | Date | null;
}) {
  const [llegada, setLlegada] = useState(() => Date.now());
  const [ahora, setAhora] = useState(() => Date.now());

  // biome-ignore lint/correctness/useExhaustiveDependencies: se reinicia con cada mensaje
  useEffect(() => {
    setLlegada(Date.now());
  }, [recibido]);

  useEffect(() => {
    const id = setInterval(() => setAhora(Date.now()), 250);
    return () => clearInterval(id);
  }, []);

  const faltan = Math.max(0, Math.ceil(PERIODO_S - (ahora - llegada) / 1000));
  const textoFecha = fecha.format(new Date(ahora));

  return (
    <span className="cs-mono inline-flex flex-wrap items-center gap-x-2 text-xs tracking-[0.04em] text-[#4c5d68]">
      <span
        className="size-[7px] rounded-[2px] bg-[#2f9e78]"
        aria-hidden="true"
      />
      <span className="first-letter:uppercase">{textoFecha}</span>
      <span aria-hidden="true">·</span>
      <span>{ultima ? hora.format(new Date(ultima)) : "--:--"}</span>
      <span aria-hidden="true">·</span>
      {/* Sin aria-live: anunciar cada segundo sería ruido. */}
      <span className="tabular-nums">
        {faltan > 0 ? `actualiza en ${faltan} s` : "actualizando…"}
      </span>
    </span>
  );
}
