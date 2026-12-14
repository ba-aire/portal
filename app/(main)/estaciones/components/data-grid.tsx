"use client";

import { useEffect, useState } from "react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import useHistoria from "@/hooks/useHistoria";
import { tarjetasDeEstacion } from "@/lib/location/frentes";
import type { InstrumentoVigente } from "@/lib/location/instrumentos";
import type { FullLocationData } from "@/lib/location/models";
import { TarjetaConsola } from "./consola/tarjeta-analizador";
import { TarjetaFrente } from "./frentes/frente-analizador";
import { ContaminantesOriginales, MeteorologicaOriginal } from "./original";
import "./consola/consola.css";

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
    <div className="mt-6 flex flex-col gap-8">
      {/* Mismo título que la sección meteorológica (barra y mayúsculas, como
          era la página), con el selector de vista en la fila. */}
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
            {/* El mismo desplegable que el resto del portal (era el nativo del
                navegador, distinto en cada sistema), con el rótulo adentro
                como en los filtros del inventario. */}
            <Select value={vista} onValueChange={(v) => setVista(v as Vista)}>
              <SelectTrigger
                aria-label="Vista de los analizadores"
                className="h-8 w-auto gap-2 bg-white px-2.5 text-[13px]"
              >
                <span className="text-muted-foreground">Vista:</span>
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
