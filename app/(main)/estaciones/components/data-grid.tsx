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
  // La historia (las curvas) la usan Compacta y Detallada; Frentes no la pide.
  const historia = useHistoria(vista === "frentes" ? null : location);
  // Se recalcula con cada mensaje del SSE (cada 5 s): alcanza para "hace N min".
  const ahora = new Date();
  // Los instalados (aunque no transmitan) y lo que transmite sin estar
  // registrado, con NOₓ primero.
  const tarjetas = tarjetasOrdenadas(instrumentos, data);

  return (
    <div
      className={cn(
        "flex flex-col gap-4 lg:grid lg:min-h-0 lg:flex-1 lg:grid-rows-[minmax(0,1fr)_auto]",
        // Compacta mide la grilla (`ALTO_CONTAMINANTES`) para el tamaño de sus
        // tarjetas, y Frentes para el de la meteorológica al costado.
        vista !== "detallada" && "lg:[container-type:size]",
        // La meteorológica va abajo de todo, salvo en Frentes con el marco
        // apaisado: ahí va al costado, en dos columnas, y los racks toman todo
        // el alto. En 1536×730 con el menú abierto el frente pasa de 290 a
        // ~360 px de ancho; en marcos más altos (1366×768, 1440×900) al
        // costado achicaba los frentes, por eso no va siempre.
        vista === "frentes" &&
          "apaisado:grid-cols-[minmax(0,1fr)_auto]! apaisado:grid-rows-[minmax(0,1fr)]!",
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
            historia={historia}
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
      <TiraMeteorologica data={data} lateral={vista === "frentes"} />
    </div>
  );
}
