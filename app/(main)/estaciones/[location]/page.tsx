import type { Metadata } from "next";
import { esEstacion, nombreEstacion } from "@/lib/estaciones";
import {
  fetchInstrumentosVigentes,
  type InstrumentoVigente,
} from "@/lib/location/instrumentos";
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

// Las estadías se leen una vez por carga de página: cambian cuando se muda un
// equipo, no cada 5 s como los valores (que llegan por SSE). Si la consulta
// falla, la página sigue: cada lectura sale con el frente genérico.
async function instrumentosDe(location: string): Promise<InstrumentoVigente[]> {
  if (!esEstacion(location)) return [];
  try {
    return await fetchInstrumentosVigentes(location);
  } catch (e) {
    console.error("No se pudieron leer los instrumentos de", location, e);
    return [];
  }
}

export default async function StationDynamicPage({
  params,
}: {
  params: Promise<{ location: string }>;
}) {
  const { location } = await params;
  const instrumentos = await instrumentosDe(location);
  return <Station location={location} instrumentos={instrumentos} />;
}
