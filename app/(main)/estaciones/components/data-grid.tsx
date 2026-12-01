import { Calendar, Clock, Droplets, Thermometer } from "lucide-react";
import { Card, CardContent, CardTitle } from "@/components/ui/card";
import { tarjetasDeEstacion } from "@/lib/location/frentes";
import type { InstrumentoVigente } from "@/lib/location/instrumentos";
import type { FullLocationData } from "@/lib/location/models";
import { cn } from "@/lib/utils";
import { TarjetaFrente } from "./frentes/frente-analizador";
import { meteorologica } from "./items";
import CardCabina from "./ui/card-cabina";

// Valor de una tarjeta: coma decimal y siempre la misma cantidad de decimales
// por variable; "s/d" si no hay dato (como en el resto del portal).
function formatoValor(
  valor: string | number | null | undefined,
  decimales: number,
): string {
  const n = typeof valor === "string" ? Number(valor) : valor;
  if (n == null || !Number.isFinite(n)) return "s/d";
  return n.toLocaleString("es-AR", {
    minimumFractionDigits: decimales,
    maximumFractionDigits: decimales,
  });
}

// Sin dato, sin unidad: "s/d" y no "s/d °C".
const conUnidad = (texto: string, unidad: string) =>
  texto === "s/d" ? texto : `${texto} ${unidad}`;

export default function DataGrid({
  data,
  instrumentos,
}: {
  data: FullLocationData;
  instrumentos: InstrumentoVigente[];
}) {
  return (
    <div className="flex flex-col">
      <header className="flex flex-col w-full gap-5 lg:gap-28 md:flex-row pb-6 items-center my-6 border-b border-primary/30 text-sm text-muted-foreground">
        {/* Condiciones de cabina */}
        <div className="flex gap-4">
          <CardCabina
            label="Temperatura Cabina"
            icon={<Thermometer className="w-4 h-4 text-primary" />}
            value={conUnidad(formatoValor(data.temp_in_mean, 1), "°C")}
          />
          <CardCabina
            label="Humedad Cabina"
            icon={<Droplets className="w-4 h-4 text-primary " />}
            value={conUnidad(formatoValor(data.hr_in_mean, 0), "%")}
          />
        </div>
        {/* Fecha y hora actualizacion*/}
        <div className="flex flex-col gap-2">
          <span className="font-medium flex items-center gap-2">
            <Calendar className="w-4 h-4" />
            {data.latest_time
              ? new Date(data.latest_time).toLocaleDateString("es-AR", {
                  weekday: "long",
                  year: "numeric",
                  month: "long",
                  day: "numeric",
                })
              : "Fecha no disponible"}
          </span>
          <span className="font-medium flex items-center gap-2">
            <Clock className="w-4 h-4" />
            Última actualización:{" "}
            {data.latest_time
              ? new Intl.DateTimeFormat("es-AR", {
                  hour: "2-digit",
                  minute: "2-digit",
                  hour12: false,
                }).format(new Date(data.latest_time))
              : "N/A"}
          </span>
        </div>
      </header>

      {/* Analizadores: una tarjeta por instrumento, con el frente de su
          modelo (BAIRE-93). Ver lib/location/frentes.ts. */}
      <section className="my-6 space-y-4" aria-label="Analizadores">
        <div className="flex items-center gap-3">
          <div className="w-1 h-6 rounded-full bg-primary" />
          <h2 className="text-lg font-bold text-foreground uppercase tracking-wider sm:text-xl">
            Contaminantes
          </h2>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 2xl:grid-cols-3 gap-4 items-start">
          {tarjetasDeEstacion(instrumentos, data).map((t) => (
            <TarjetaFrente key={t.measurement} t={t} />
          ))}
        </div>
      </section>

      {/* Meteorologica Title */}
      <section className="my-6 space-y-4" aria-label="Meteorológica">
        <div className="flex items-center gap-3">
          <div className="w-1 h-6 rounded-full bg-primary" />
          <h2 className="text-lg font-semibold text-foreground uppercase tracking-wider sm:text-xl">
            Meteorológica
          </h2>
        </div>
        {/* Grid Meteorológica */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
          {meteorologica.map((meteo) => {
            const IconComponent = meteo.icon;
            const value = data[meteo.key];
            return (
              <Card
                key={meteo.key}
                className="relative py-3 px-5 overflow-hidden border border-primary/60 bg-gradient-to-br from-secondary/20 to-secondary/50 backdrop-blur-sm transition-all duration-300 hover:shadow-md shadow-sm shadow-black/30"
              >
                <CardTitle className="text-sm font-semibold text-primary">
                  {meteo.nombre}
                </CardTitle>
                <CardContent className="p-0 my-1 flex justify-between items-center text-primary/80">
                  <IconComponent className="w-5 h-5" />
                  <div
                    className={cn(
                      "text-xl font-bold transition-colors",
                      value == null ? "text-primary/70" : "text-primary",
                    )}
                  >
                    {formatoValor(value, meteo.decimales)}{" "}
                    <span className="text-xs">{meteo.unidad}</span>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      </section>
    </div>
  );
}
