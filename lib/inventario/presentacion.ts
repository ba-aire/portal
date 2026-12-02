import { nombreEquipo } from "@/lib/revision/presentacion";
import type { Instrumento, Movimiento, TipoEnLog } from "./models";

// Lo que la pantalla de Inventario necesita para mostrar y armar pedidos, sin
// React: se prueba aparte.

/**
 * El valor de un <input type="datetime-local"> ("2026-10-01T15:00") leído
 * COMO HORA DE BUENOS AIRES, a ISO con su zona. No como hora del navegador: un
 * movimiento es un hecho de la cabina, y quien lo registra copia la hora de su
 * planilla, no la de su compu. Argentina no tiene horario de verano desde
 * 2009, así que es siempre -03:00. Null si está vacío o es inválido.
 */
export function buenosAiresAIso(valor: string): string | null {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(valor)) return null;
  const d = new Date(`${valor}:00-03:00`);
  return Number.isNaN(d.getTime()) ? null : `${valor}:00-03:00`;
}

/** Un instante en hora de Buenos Aires: "01/10/2026 15:00". */
export function formatearBuenosAires(iso: string) {
  return new Date(iso).toLocaleString("es-AR", {
    timeZone: "America/Argentina/Buenos_Aires",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
}

/** Ahora, como valor de un datetime-local en hora de Buenos Aires. */
export function ahoraBuenosAires(ahora = new Date()): string {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat("en-CA", {
      timeZone: "America/Argentina/Buenos_Aires",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    })
      .formatToParts(ahora)
      .map((x) => [x.type, x.value]),
  );
  return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}`;
}

export const ETIQUETA_TIPO: Record<TipoEnLog, string> = {
  alta: "Alta",
  instalacion: "Instalación",
  mudanza: "Mudanza",
  retiro: "Retiro",
  anulacion: "Anulación",
};

export const ETIQUETA_PROCEDENCIA: Record<Movimiento["procedencia"], string> = {
  portal: "Portal",
  migracion: "Consola",
  importacion: "Importado",
};

/** "Catalinas · NOx", con el nombre de la estación si está en el catálogo. */
export function nombreLugar(
  lugar: { station_code: string; measurement: string },
  estaciones: { station_code: string; station_name: string }[] = [],
) {
  const estacion =
    estaciones.find((e) => e.station_code === lugar.station_code)
      ?.station_name ?? lugar.station_code;
  return `${estacion} · ${nombreEquipo(lugar.measurement)}`;
}

/** "THERMO 42i · CM23067047" */
export function nombreAparato(a: {
  marca: string | null;
  modelo: string | null;
  serie: string | null;
}) {
  return `${a.marca ?? "?"} ${a.modelo ?? "?"} · ${a.serie ?? "?"}`;
}

/**
 * Qué hizo un movimiento, en una línea: "Catalinas · NOx → Córdoba · NOx".
 * Una anulación dice a cuál anuló; un alta, su configuración.
 */
export function detalleMovimiento(
  m: Movimiento,
  estaciones: { station_code: string; station_name: string }[] = [],
) {
  switch (m.tipo) {
    case "alta": {
      const partes = [
        m.cadencia_seg != null
          ? `cadencia ${m.cadencia_seg} s`
          : "sin cadencia",
        m.rango_operativo != null ? `rango ${m.rango_operativo}` : null,
      ];
      return partes.filter(Boolean).join(", ");
    }
    case "instalacion":
      return m.destino ? `en ${nombreLugar(m.destino, estaciones)}` : "";
    case "retiro":
      return m.origen ? `de ${nombreLugar(m.origen, estaciones)}` : "";
    case "mudanza":
      return m.origen && m.destino
        ? `${nombreLugar(m.origen, estaciones)} → ${nombreLugar(m.destino, estaciones)}`
        : "";
    case "anulacion":
      return `anula el #${m.anula_a}`;
  }
}

// ---- Vistas ------------------------------------------------------------------------

type Estacion = { station_code: string; station_name: string };

export type EstadoEquipo = "todos" | "instalados" | "sin_instalar";

export type FiltroEquipos = {
  /** Busca en marca, modelo y número de serie, sin distinguir mayúsculas. */
  texto?: string;
  /** Solo los instalados en esa estación. */
  estacion?: string | null;
  estado?: EstadoEquipo;
  /** "MARCA|MODELO", como lo arma el select. */
  modelo?: string | null;
};

/** Saca tildes y pasa a minúsculas: "Córdoba" y "cordoba" son la misma búsqueda. */
const normalizar = (s: string) =>
  s
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase();

export function filtrarInstrumentos<T extends Instrumento>(
  instrumentos: T[],
  f: FiltroEquipos,
): T[] {
  const palabras = normalizar(f.texto ?? "")
    .split(/\s+/)
    .filter(Boolean);
  return instrumentos.filter((i) => {
    const instalado = i.station_code !== null;
    if (f.estado === "instalados" && !instalado) return false;
    if (f.estado === "sin_instalar" && instalado) return false;
    if (f.estacion && i.station_code !== f.estacion) return false;
    if (f.modelo && `${i.marca}|${i.modelo}` !== f.modelo) return false;
    if (palabras.length === 0) return true;
    const pajar = normalizar(`${i.marca} ${i.modelo} ${i.serie}`);
    return palabras.every((p) => pajar.includes(p));
  });
}

export type GrupoUbicacion = {
  /** station_code, o null para lo que no está en ninguna cabina. */
  station_code: string | null;
  nombre: string;
  instrumentos: Instrumento[];
};

/**
 * Los equipos agrupados por dónde están: una cabina por estación, en el orden
 * del catálogo (con las que no tienen nada instalado también, para que se vea
 * que están vacías), y al final lo que no está en ninguna cabina. Dentro de
 * cada cabina, por equipo (co, meteo, nox...).
 */
export function agruparPorUbicacion(
  instrumentos: Instrumento[],
  estaciones: Estacion[],
): GrupoUbicacion[] {
  const porEstacion = new Map<string, Instrumento[]>();
  const fuera: Instrumento[] = [];
  for (const i of instrumentos) {
    if (i.station_code === null) {
      fuera.push(i);
      continue;
    }
    const lista = porEstacion.get(i.station_code) ?? [];
    lista.push(i);
    porEstacion.set(i.station_code, lista);
  }
  const ordenar = (l: Instrumento[]) =>
    [...l].sort(
      (a, b) =>
        (a.measurement ?? "").localeCompare(b.measurement ?? "") ||
        nombreAparato(a).localeCompare(nombreAparato(b)),
    );
  const grupos: GrupoUbicacion[] = estaciones.map((e) => ({
    station_code: e.station_code,
    nombre: e.station_name,
    instrumentos: ordenar(porEstacion.get(e.station_code) ?? []),
  }));
  // Una estación que no está en el catálogo no se esconde.
  for (const [code, lista] of porEstacion) {
    if (!estaciones.some((e) => e.station_code === code)) {
      grupos.push({
        station_code: code,
        nombre: lista[0].station_name ?? code,
        instrumentos: ordenar(lista),
      });
    }
  }
  grupos.push({
    station_code: null,
    nombre: "Fuera de cabina",
    instrumentos: [...fuera].sort((a, b) =>
      nombreAparato(a).localeCompare(nombreAparato(b)),
    ),
  });
  return grupos;
}
