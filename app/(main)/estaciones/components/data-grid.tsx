"use client";

import useHistoria from "@/hooks/useHistoria";
import type { InstrumentoVigente } from "@/lib/location/instrumentos";
import type { FullLocationData } from "@/lib/location/models";
import { cn } from "@/lib/utils";
import {
  ContaminantesCompacta,
  RotuloSeccion,
  SinAnalizadores,
  TiraMeteorologica,
  tarjetasOrdenadas,
} from "./compacta";
import { ContaminantesDetallada } from "./detallada";
import { GrillaFrentes } from "./grilla-frentes";
import type { Vista } from "./vista";

/**
 * Lo que va debajo del encabezado, según la vista (BAIRE-164). Las tres llenan
 * la pantalla desde lg, sin scroll: la tira meteorológica, con sus tarjetas
 * 1,6 : 1, toma su alto y los contaminantes el resto. En el teléfono la
 * página scrollea.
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
  // Los instalados (aunque no transmitan) y lo que transmite sin estar
  // registrado, con NOₓ primero.
  const tarjetas = tarjetasOrdenadas(instrumentos, data);

  return (
    <div
      className={cn(
        "flex flex-col gap-4 lg:grid lg:min-h-0 lg:flex-1 lg:grid-rows-[minmax(0,1fr)_auto] lg:[--gap-meteo:8px] xl:[--gap-meteo:12px] [--max-tarjeta:280px] [--max-meteo:168px] min-[1920px]:[--max-tarjeta:340px] min-[1920px]:[--max-meteo:200px]",
        // Compacta mide la grilla (`ALTO_CONTAMINANTES`) para el tamaño de sus
        // tarjetas. En las tres vistas la meteorológica va abajo de todo.
        vista === "compacta" && "lg:[container-type:size]",
      )}
    >
      <section
        aria-labelledby="titulo-contaminantes"
        className="flex min-h-0 flex-col gap-3"
      >
        <RotuloSeccion id="titulo-contaminantes">Contaminantes</RotuloSeccion>
        {tarjetas.length === 0 ? (
          <SinAnalizadores />
        ) : vista === "compacta" ? (
          <ContaminantesCompacta
            data={data}
            instrumentos={instrumentos}
            ahora={ahora}
          />
        ) : vista === "detallada" ? (
          <ContaminantesDetallada
            tarjetas={tarjetas}
            data={data}
            historia={historia}
            ahora={ahora}
          />
        ) : (
          <GrillaFrentes tarjetas={tarjetas} />
        )}
      </section>
      <TiraMeteorologica data={data} />
    </div>
  );
}
