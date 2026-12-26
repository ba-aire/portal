import type { Estacion } from "@/lib/estaciones";
import { tarjetasDeEstacion } from "./frentes";
import type { InstrumentoVigente } from "./instrumentos";
import type { FullLocationData } from "./models";

/** Cuántos equipos de una estación están en alarma o no transmiten. */
export interface AvisosEstacion {
  alarma: number;
  sinLectura: number;
}

export type Avisos = Partial<Record<Estacion, AvisosEstacion>>;

/**
 * Los avisos del menú lateral, con la misma cuenta que la página de la estación
 * (`tarjetasDeEstacion`): un equipo es uno, aunque dé tres lecturas (NOₓ). La
 * estación meteorológica no tiene status: solo cuenta si no transmite.
 */
export function avisosDe(
  instrumentos: InstrumentoVigente[],
  data: FullLocationData,
): AvisosEstacion {
  const tarjetas = tarjetasDeEstacion(instrumentos, data);
  const meteoCaida =
    instrumentos.some((i) => i.measurement === "meteo") &&
    data.freshness?.meteo !== "fresh";
  return {
    alarma: tarjetas.filter((t) => t.estado === "alarma").length,
    sinLectura:
      tarjetas.filter((t) => t.estado === "sindatos").length +
      Number(meteoCaida),
  };
}

/** «1 equipo en alarma, 2 sin lectura»; vacío si no hay nada que avisar. */
export function textoAvisos(a: AvisosEstacion | undefined): string {
  if (!a) return "";
  const partes: string[] = [];
  const equipos = (n: number) => (n === 1 ? "1 equipo" : `${n} equipos`);
  if (a.alarma) partes.push(`${equipos(a.alarma)} en alarma`);
  if (a.sinLectura)
    partes.push(
      `${partes.length ? a.sinLectura : equipos(a.sinLectura)} sin lectura`,
    );
  return partes.join(", ");
}
