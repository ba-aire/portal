"use client";

import { AlertCircle, Loader2, WifiOff } from "lucide-react";
import { ESCALA_ESTADO, ESCALA_ESTADO_MENSAJE } from "@/components/page-header";
import { Card, CardContent } from "@/components/ui/card";
import useSSE from "@/hooks/useSSE";
import { withBasePath } from "@/lib/base-path";
import type { InstrumentoVigente } from "@/lib/location/instrumentos";
import type { FullLocationData } from "@/lib/location/models";
import { cn } from "@/lib/utils";
import DataGrid from "./data-grid";
import { EncabezadoEstacion } from "./encabezado";
import { ESCALA_ESTACION } from "./escala";
import { useVista } from "./vista";

export default function Station({
  location,
  instrumentos,
}: {
  location: string;
  /** Los instalados hoy en la estación: deciden qué frente dibuja cada tarjeta. */
  instrumentos: InstrumentoVigente[];
}) {
  const { data, error, status } = useSSE<FullLocationData>(
    withBasePath(`/api/${location}`),
  );
  const [vista, setVista] = useVista();
  // Las tres vistas llenan la pantalla desde `lg`, sin scroll (BAIRE-164);
  // por debajo de 640 px de alto ya no entran y la página vuelve a
  // scrollear. En el teléfono la página scrollea como siempre. El alto es el
  // del marco (h-screen con p-3), no un 100 % del contenedor: con un
  // porcentaje, si el contenido no entraba (las filas de Detallada) el
  // contenedor crecía y la meteorológica quedaba fuera de la pantalla.
  const pantalla = status === "open" && data;
  return (
    <div
      className={cn(
        "flex w-full flex-col gap-4 p-4 md:p-5",
        // Los tamaños de cada franja de pantalla: `escala.ts`.
        ESCALA_ESTACION,
        pantalla
          ? // Contenedor `estacion` desde lg, con alto definido: lo mide la
            // variante `apaisado:` (globals.css).
            "min-h-full lg:h-[calc(100vh-1.5rem)] lg:min-h-[640px] lg:[container:estacion/size]"
          : "h-full",
      )}
    >
      <EncabezadoEstacion
        location={location}
        data={status === "open" ? data : null}
        vista={vista}
        onVista={setVista}
      />

      {/* Estado desconectado */}
      {status === "closed" && !data && (
        <Card className="bg-white/95 backdrop-blur-xs border-border/60">
          <CardContent className="flex flex-col items-center justify-center text-center">
            <div className="p-6 bg-muted/50 rounded-full">
              <WifiOff className="w-16 h-16 text-muted-foreground" />
            </div>
            <h3
              className={cn(
                "font-bold text-muted-foreground mb-3",
                ESCALA_ESTADO,
              )}
            >
              No conectado
            </h3>
          </CardContent>
        </Card>
      )}

      {/* Estado conectando */}
      {status === "connecting" && (
        <div className="w-full h-full flex flex-col items-center justify-center text-center">
          <div className="p-6 bg-primary/10 rounded-full mb-6">
            <Loader2 className="w-16 h-16 text-primary animate-spin" />
          </div>
          <h3 className={cn("font-bold text-primary mb-3", ESCALA_ESTADO)}>
            Conectando...
          </h3>
        </div>
      )}

      {/* Estado de error */}
      {error && (
        <div className="w-full h-full flex flex-col items-center justify-center text-center">
          <div className="p-6 bg-destructive/10 rounded-full mb-6 shadow-lg">
            <AlertCircle className="w-16 h-16 text-destructive" />
          </div>
          <h3 className={cn("font-bold text-destructive mb-3", ESCALA_ESTADO)}>
            Error de conexión
          </h3>
          <p
            className={cn(
              "text-destructive/80 mb-6 max-w-lg",
              ESCALA_ESTADO_MENSAJE,
            )}
          >
            {error}
          </p>
        </div>
      )}

      {/* Estado conectado y con datos */}
      {status === "open" && data && (
        <DataGrid
          location={location}
          data={data}
          instrumentos={instrumentos}
          vista={vista}
        />
      )}
    </div>
  );
}
