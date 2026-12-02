"use client";

import { Droplets, Thermometer } from "lucide-react";
import { IBM_Plex_Mono } from "next/font/google";
import { useEffect, useState } from "react";
import useHistoria from "@/hooks/useHistoria";
import { tarjetasDeEstacion } from "@/lib/location/frentes";
import type { InstrumentoVigente } from "@/lib/location/instrumentos";
import type { FullLocationData } from "@/lib/location/models";
import { cn } from "@/lib/utils";
import { formatoValor, horaMinuto } from "./consola/graficos";
import { TarjetaConsola } from "./consola/tarjeta-analizador";
import { TarjetaFrente } from "./frentes/frente-analizador";
import { ContaminantesOriginales, MeteorologicaOriginal } from "./original";
import CardCabina from "./ui/card-cabina";
import "./consola/consola.css";

// next/font la descarga en el build y la sirve el portal (CSP font-src 'self').
const fuenteMono = IBM_Plex_Mono({
  weight: ["400", "500", "600"],
  subsets: ["latin"],
  variable: "--cs-fuente-mono",
});

/** Las tres vistas de los analizadores (BAIRE-93, dirección "B · Consola"). */
const VISTAS = [
  { valor: "compacta", nombre: "Compacta" },
  { valor: "detallada", nombre: "Detallada" },
  { valor: "frentes", nombre: "Frentes" },
] as const;
type Vista = (typeof VISTAS)[number]["valor"];
const CLAVE_VISTA = "estaciones.vista";

/** La vista elegida se recuerda en el navegador; sin almacenamiento, compacta. */
function useVista(): [Vista, (v: Vista) => void] {
  const [vista, setVista] = useState<Vista>("compacta");
  useEffect(() => {
    try {
      const v = localStorage.getItem(CLAVE_VISTA);
      if (VISTAS.some((x) => x.valor === v)) setVista(v as Vista);
    } catch {
      // Navegación privada o almacenamiento bloqueado: queda la de siempre.
    }
  }, []);
  const elegir = (v: Vista) => {
    setVista(v);
    try {
      localStorage.setItem(CLAVE_VISTA, v);
    } catch {
      // Igual cambia en pantalla.
    }
  };
  return [vista, elegir];
}

// Sin dato, sin unidad: "s/d" y no "s/d °C".
const conUnidad = (texto: string, unidad: string) =>
  texto === "s/d" ? texto : `${texto} ${unidad}`;

const num = (v: number | null | undefined) => v ?? null;

export default function DataGrid({
  location,
  data,
  instrumentos,
}: {
  location: string;
  data: FullLocationData;
  instrumentos: InstrumentoVigente[];
}) {
  const [vista, setVista] = useVista();
  const historia = useHistoria(location);
  // Se recalcula con cada mensaje del SSE (cada 5 s): alcanza para "hace N min".
  const ahora = new Date();
  const tarjetas = tarjetasDeEstacion(instrumentos, data);

  return (
    <div className={cn("flex flex-col gap-8", fuenteMono.variable)}>
      {/* Condiciones de cabina, debajo del nombre de la estación */}
      <div className="mt-4 flex gap-4">
        <CardCabina
          label="Temperatura Cabina"
          icon={<Thermometer className="w-4 h-4 text-primary" />}
          value={conUnidad(formatoValor(num(data.temp_in_mean), 1), "°C")}
        />
        <CardCabina
          label="Humedad Cabina"
          icon={<Droplets className="w-4 h-4 text-primary " />}
          value={conUnidad(formatoValor(num(data.hr_in_mean), 0), "%")}
        />
      </div>

      {/* Mismo título que la sección meteorológica (barra y mayúsculas, como
          era la página), con el selector de vista y el "en vivo" en la fila. */}
      <section className="space-y-4" aria-labelledby="titulo-contaminantes">
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
            <div className="flex items-center gap-3">
              <div className="h-6 w-1 rounded-full bg-primary" />
              <h2
                id="titulo-contaminantes"
                className="text-lg font-bold text-foreground uppercase tracking-wider sm:text-xl"
              >
                Contaminantes
              </h2>
            </div>
            <label className="inline-flex items-center gap-2 text-xs text-[#4c5d68]">
              Vista
              <select
                value={vista}
                onChange={(e) => setVista(e.target.value as Vista)}
                className="h-8 cursor-pointer rounded-lg border border-[#c3d0d6] bg-white pr-7 pl-2.5 text-[13px] text-[#13394f] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2f7d8f]"
              >
                {VISTAS.map((v) => (
                  <option key={v.valor} value={v.valor}>
                    {v.nombre}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <span className="cs-mono inline-flex items-center gap-2 text-xs tracking-[0.04em] text-[#4c5d68]">
            <span
              className="size-[7px] rounded-[2px] bg-[#2f9e78]"
              aria-hidden="true"
            />
            EN VIVO ·{" "}
            {data.latest_time ? horaMinuto(data.latest_time) : "--:--"} · cada 5
            s
          </span>
        </div>

        {vista === "compacta" && <ContaminantesOriginales data={data} />}
        {vista === "frentes" && (
          <div className="grid grid-cols-1 gap-x-6 gap-y-7 md:grid-cols-2 xl:grid-cols-3">
            {tarjetas.map((t) => (
              <TarjetaFrente key={t.measurement} t={t} soloFrente />
            ))}
          </div>
        )}
        {vista === "detallada" && (
          // Columnas de 280 px como mínimo que se reparten todo el ancho: en
          // 1280 entran cuatro, sin el hueco a la derecha de un ancho fijo.
          <div className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,280px),1fr))] gap-4">
            {tarjetas.map((t) => {
              const ts = data.timestamps[t.measurement];
              return (
                <TarjetaConsola
                  key={t.measurement}
                  t={t}
                  vista="detallada"
                  minutos={historia?.minutos[t.measurement]}
                  horas={historia?.horas.pm10}
                  ultima={ts ? new Date(ts) : null}
                  ahora={ahora}
                />
              );
            })}
          </div>
        )}
      </section>

      <MeteorologicaOriginal data={data} />
    </div>
  );
}
