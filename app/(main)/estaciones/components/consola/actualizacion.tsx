"use client";

import { useEffect, useState } from "react";

const ZONA = "America/Argentina/Buenos_Aires";
const fecha = new Intl.DateTimeFormat("es-AR", {
  weekday: "long",
  day: "numeric",
  month: "long",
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
 * La fecha de hoy y un reloj con segundos, en hora argentina. Arranca vacío y
 * se llena en el navegador: con la hora en el render del servidor, la
 * hidratación no coincidiría.
 */
export function Reloj() {
  const [ahora, setAhora] = useState<Date | null>(null);

  useEffect(() => {
    setAhora(new Date());
    const id = setInterval(() => setAhora(new Date()), 1000);
    return () => clearInterval(id);
  }, []);

  return (
    <span className="cs-mono inline-flex flex-wrap items-center gap-x-2 text-xs tracking-[0.04em] text-[#4c5d68]">
      <span
        className="size-[7px] rounded-[2px] bg-[#2f9e78]"
        aria-hidden="true"
      />
      <span className="first-letter:uppercase">
        {ahora ? fecha.format(ahora) : ""}
      </span>
      <span aria-hidden="true">·</span>
      {/* Sin aria-live: anunciar cada segundo sería ruido. */}
      <time className="tabular-nums">
        {ahora ? hora.format(ahora) : "--:--:--"}
      </time>
    </span>
  );
}
