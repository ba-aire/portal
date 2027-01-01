"use client";

import { AlertCircle, Loader2 } from "lucide-react";
import { ESCALA_ESTADO, ESCALA_ESTADO_MENSAJE } from "@/components/page-header";
import { usePublicarAvisos } from "@/hooks/useAvisos";
import useHistoria, { useDias } from "@/hooks/useHistoria";
import useSSE from "@/hooks/useSSE";
import { withBasePath } from "@/lib/base-path";
import type { Estacion } from "@/lib/estaciones";
import { avisosDe } from "@/lib/location/avisos";
import { tarjetasDeEstacion } from "@/lib/location/frentes";
import type {
  CilindroConectado,
  InstrumentoVigente,
} from "@/lib/location/instrumentos";
import type { Posiciones } from "@/lib/location/mapa";
import type { FullLocationData } from "@/lib/location/models";
import { cn } from "@/lib/utils";
import { Cabina } from "./cabina";
import { EncabezadoEstacion } from "./encabezado";
import { ESCALA_ESTACION } from "./escala";
import { FUENTES_FRENTE } from "./frentes/fuentes";
import { GrillaFrentes } from "./grilla-frentes";
import { Lecturas } from "./lecturas";
import { Meteorologica, tieneMeteo } from "./meteorologica";
import { useVista } from "./vista";

export default function Station({
  location,
  instrumentos,
  cilindros,
  posiciones,
}: {
  location: Estacion;
  /** Los instalados hoy; null si no se pudieron leer. */
  instrumentos: InstrumentoVigente[] | null;
  cilindros: CilindroConectado[];
  /** Dónde está cada cabina; null si no se pudo leer. */
  posiciones: Posiciones | null;
}) {
  const { data, recibido, cortado } = useSSE<FullLocationData>(
    withBasePath(`/api/${location}`),
  );
  const historia = useHistoria(location);
  const dias = useDias(location);
  const [vista, setVista] = useVista();
  const frentes = vista === "frentes";
  const tarjetas = data ? tarjetasDeEstacion(instrumentos ?? [], data) : [];
  // En Frentes, sin estación meteorológica a la derecha va solo el aviso: no crece.
  const proporcional =
    !frentes || (data != null && tieneMeteo(data, instrumentos));
  usePublicarAvisos(
    location,
    data && instrumentos && !cortado ? avisosDe(instrumentos, data) : null,
  );

  return (
    // El contenedor `estacion` de las variantes `mediana:` y `ancha:`
    // (globals.css). El alto va en el hijo: un contenedor no se mide a sí mismo.
    <div
      className={cn(
        "flex w-full flex-1 flex-col leading-[1.35] [container:estacion/inline-size]",
        ESCALA_ESTACION,
        FUENTES_FRENTE,
      )}
    >
      {/* Con marco ancho la página llena la pantalla sin scroll; por debajo de
          640 px de alto ya no entra y scrollea. El alto es el del marco (h-dvh
          con p-3), no un 100 %: con un porcentaje, un contenido más alto
          estiraba el contenedor en vez de ajustarse a él. */}
      <div
        data-vista={vista}
        className={cn(
          "flex flex-1 flex-col",
          // Si el contenido no entra, scrollea la página y no la Cabina.
          data &&
            "ancha:min-h-[max(640px,calc(100dvh-1.5rem))] ancha:flex-none",
        )}
      >
        <div className="shrink-0 px-4 pb-3 pt-4 md:px-6 md:pt-6">
          <EncabezadoEstacion
            location={location}
            posiciones={posiciones}
            recibido={recibido}
            cortado={cortado}
            vista={vista}
            onVista={setVista}
          />
        </div>

        {/* Todo lo demás, en una hoja punteada de borde a borde: sus márgenes
            son los de la página y las tarjetas quedan alineadas con el título. */}
        <div className="hoja-punteada flex min-h-0 flex-1 flex-col rounded-t-2xl border-t border-border p-4 md:px-6 md:pb-6 md:pt-5">
          {!data && (
            <div
              role="status"
              className="flex flex-1 flex-col items-center justify-center gap-3 text-center"
            >
              {cortado ? (
                <AlertCircle aria-hidden className="size-12 text-destructive" />
              ) : (
                <Loader2
                  aria-hidden
                  className="size-12 animate-spin text-primary"
                />
              )}
              <h2
                className={cn(
                  "font-bold",
                  ESCALA_ESTADO,
                  cortado ? "text-destructive" : "text-primary",
                )}
              >
                {cortado ? "No llegan las lecturas" : "Conectando…"}
              </h2>
              {cortado && (
                <p className={cn("text-tenue", ESCALA_ESTADO_MENSAJE)}>
                  La página sigue intentando conectarse.
                </p>
              )}
            </div>
          )}

          {data && recibido != null && (
            <div
              className={cn(
                "flex min-h-0 flex-1 flex-col gap-5 ancha:grid ancha:grid-cols-[minmax(0,1fr)_var(--riel)] ancha:gap-4",
                proporcional && "columna-derecha-proporcional",
              )}
            >
              {frentes ? (
                <GrillaFrentes tarjetas={tarjetas} historia={historia} />
              ) : (
                <Lecturas
                  tarjetas={tarjetas}
                  historia={historia}
                  dias={dias}
                  ahora={recibido}
                />
              )}
              <aside
                aria-label={
                  frentes ? "Meteorológica" : "Meteorológica y cabina"
                }
                className={cn(
                  "grid min-h-0 min-w-0 content-start gap-4 mediana:grid-cols-2 ancha:flex ancha:flex-col",
                  !frentes && "ancha:gap-3",
                )}
              >
                <Meteorologica
                  data={data}
                  instrumentos={instrumentos}
                  ahora={recibido}
                  frente={frentes}
                />
                {/* En Frentes van solo los equipos: la cabina se lee en la consola. */}
                {!frentes && (
                  <Cabina
                    data={data}
                    instrumentos={instrumentos}
                    tarjetas={tarjetas}
                    cilindros={cilindros}
                  />
                )}
              </aside>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
