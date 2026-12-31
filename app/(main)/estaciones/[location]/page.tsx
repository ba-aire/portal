import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { esEstacion, nombreEstacion } from "@/lib/estaciones";
import {
  fetchCilindrosConectados,
  fetchInstrumentosVigentes,
  fetchZona,
} from "@/lib/location/instrumentos";
import { fetchPosiciones } from "@/lib/location/posiciones";
import Station from "../components/station";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ location: string }>;
}): Promise<Metadata> {
  const { location } = await params;
  // Mismo nombre que el menú lateral (p. ej. "catalinas" se muestra como "La Boca").
  return {
    title: esEstacion(location)
      ? `BA Aire - ${nombreEstacion(location)}`
      : "BA Aire - Estaciones",
    description: "Estaciones de monitoreo atmosférico",
  };
}

// El inventario se lee una vez por carga de página: cambia cuando se muda un
// equipo, no cada 5 s como los valores (que llegan por SSE), y lo mismo la
// posición de las cabinas y la descripción de la zona. Si una consulta falla,
// la página sigue sin ese dato.
async function oNada<T>(que: string, lectura: Promise<T>): Promise<T | null> {
  try {
    return await lectura;
  } catch (e) {
    console.error("No se pudo leer", que, e);
    return null;
  }
}

export default async function StationDynamicPage({
  params,
}: {
  params: Promise<{ location: string }>;
}) {
  const { location } = await params;
  if (!esEstacion(location)) notFound();
  const [instrumentos, cilindros, posiciones, zona] = await Promise.all([
    oNada("los instrumentos", fetchInstrumentosVigentes(location)),
    oNada("los cilindros", fetchCilindrosConectados(location)),
    oNada("la posición de las cabinas", fetchPosiciones()),
    oNada("la descripción de la estación", fetchZona(location)),
  ]);
  return (
    // `key`: al pasar de una estación a otra la página se monta de nuevo, y no
    // se ven por un instante los valores de la anterior.
    <Station
      key={location}
      location={location}
      instrumentos={instrumentos}
      cilindros={cilindros ?? []}
      posiciones={posiciones}
      zona={zona}
    />
  );
}
