"use client";

import useHistoria from "@/hooks/useHistoria";
import { tarjetasDeEstacion } from "@/lib/location/frentes";
import type { InstrumentoVigente } from "@/lib/location/instrumentos";
import type { FullLocationData } from "@/lib/location/models";
import {
  ContaminantesCompacta,
  RotuloSeccion,
  TiraMeteorologica,
} from "./compacta";
import { TarjetaConsola } from "./consola/tarjeta-analizador";
import { TarjetaFrente } from "./frentes/frente-analizador";
import type { Vista } from "./vista";
import "./consola/consola.css";

/**
 * Lo que va debajo del encabezado, según la vista. La Compacta (BAIRE-164)
 * llena la pantalla: los contaminantes en unas tres cuartas partes del alto y
 * la tira meteorológica en el resto. Detallada y Frentes siguen scrolleando,
 * con la misma tira al pie, hasta que se rediseñen.
 */
export default function DataGrid({
  location,
  data,
  instrumentos,
  vista,
}: {
  location: string;
  data: FullLocationData;
  instrumentos: InstrumentoVigente[];
  vista: Vista;
}) {
  // La historia solo la usa Detallada: sin ella no se pide.
  const historia = useHistoria(vista === "detallada" ? location : null);
  // Se recalcula con cada mensaje del SSE (cada 5 s): alcanza para "hace N min".
  const ahora = new Date();

  if (vista === "compacta") {
    return (
      <div className="flex flex-col gap-4 lg:grid lg:min-h-0 lg:flex-1 lg:grid-rows-[minmax(0,75fr)_minmax(0,18fr)]">
        <section
          aria-labelledby="titulo-contaminantes"
          className="flex min-h-0 flex-col gap-2"
        >
          <RotuloSeccion id="titulo-contaminantes">Contaminantes</RotuloSeccion>
          <ContaminantesCompacta
            data={data}
            instrumentos={instrumentos}
            ahora={ahora}
          />
        </section>
        <TiraMeteorologica data={data} />
      </div>
    );
  }

  const tarjetas = tarjetasDeEstacion(instrumentos, data);
  return (
    <div className="flex flex-col gap-6">
      <section
        aria-labelledby="titulo-contaminantes"
        className="flex flex-col gap-2"
      >
        <RotuloSeccion id="titulo-contaminantes">Contaminantes</RotuloSeccion>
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
      <TiraMeteorologica data={data} className="min-h-24" />
    </div>
  );
}
