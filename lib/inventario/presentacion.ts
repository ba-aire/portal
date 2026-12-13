import { nombreEquipo } from "@/lib/revision/presentacion";
import {
  type CatalogoInventario,
  ESTADO_BAJA,
  type Instrumento,
  type Movimiento,
  type Sitio,
  type TipoEnLog,
} from "./models";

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
  // `ubicacion` en la base: de un sitio a otro sin medir.
  ubicacion: "Traslado",
  cambio_estado: "Cambio de estado",
  baja: "Baja",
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

/** Lo que necesitan los nombres: el catálogo, o la parte que haya. */
export type Nombres = Partial<
  Pick<CatalogoInventario, "estaciones" | "sitios" | "estados">
>;

/** "Laboratorio", o el código si no está en el catálogo. */
export function nombreSitio(codigo: string, nombres: Nombres = {}) {
  return nombres.sitios?.find((s) => s.sitio_code === codigo)?.nombre ?? codigo;
}

/**
 * Los sitios que se ofrecen como destino de un movimiento y en el filtro de
 * ubicación: los activos (data V27), sin el sitio donde ya está, si se pasa.
 * La base rechaza igual un destino inactivo.
 */
export function sitiosActivos(sitios: Sitio[], salvo?: string | null): Sitio[] {
  return sitios.filter((s) => s.activo && s.sitio_code !== salvo);
}

/** "En mantenimiento", o el código si no está en el catálogo. */
export function nombreEstado(estado: string, nombres: Nombres = {}) {
  return nombres.estados?.find((e) => e.estado === estado)?.nombre ?? estado;
}

/**
 * Qué hizo un movimiento, en una línea: "Catalinas · NOx → Córdoba · NOx".
 * Una anulación dice a cuál anuló; un alta, su configuración.
 */
export function detalleMovimiento(m: Movimiento, nombres: Nombres = {}) {
  const estaciones = nombres.estaciones ?? [];
  const sitio = (c: string | null) => (c ? nombreSitio(c, nombres) : null);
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
    case "retiro": {
      const de = m.origen ? `de ${nombreLugar(m.origen, estaciones)}` : "";
      // Sin destino: un retiro de antes de V23, que no dijo a dónde fue.
      const a =
        m.destino_sitio === null
          ? "sin destino registrado"
          : m.destino_sitio === m.origen_sitio
            ? "queda en la cabina, sin medir"
            : `a ${sitio(m.destino_sitio)}`;
      return [de, a].filter(Boolean).join(", ");
    }
    case "mudanza":
      return m.origen && m.destino
        ? `${nombreLugar(m.origen, estaciones)} → ${nombreLugar(m.destino, estaciones)}`
        : "";
    case "ubicacion":
      return m.origen_sitio
        ? `${sitio(m.origen_sitio)} → ${sitio(m.destino_sitio)}`
        : `a ${sitio(m.destino_sitio)}`;
    case "cambio_estado":
      return m.estado ? `a ${nombreEstado(m.estado, nombres)}` : "";
    case "baja":
      return m.origen_sitio ? `estaba en ${sitio(m.origen_sitio)}` : "";
    case "anulacion":
      return `anula el #${m.anula_a}`;
  }
}

/**
 * Dónde está un equipo, en una línea: "La Boca · NOx" si mide, "Laboratorio",
 * "La Boca (sin medir)" si está en una cabina sin puesto, o null si no está
 * ubicado.
 */
export function dondeEsta(i: Instrumento, nombres: Nombres = {}) {
  if (i.station_code && i.measurement) {
    return nombreLugar(
      { station_code: i.station_code, measurement: i.measurement },
      nombres.estaciones,
    );
  }
  if (!i.sitio_code) return null;
  const nombre = i.sitio_nombre ?? nombreSitio(i.sitio_code, nombres);
  return i.sitio_tipo === "cabina" ? `${nombre} (sin medir)` : nombre;
}

/**
 * El sitio de un equipo, sin el puesto: "La Boca", "Service externo", o null
 * si no está ubicado. Es la columna Ubicación; si mide o no va en Uso
 * (BAIRE-153). Un movimiento de V22 no tiene sitio: el de un equipo instalado
 * es la cabina de su estación.
 */
export function sitioDelEquipo(
  i: Pick<Instrumento, "sitio_code" | "sitio_nombre" | "station_code">,
  nombres: Nombres = {},
) {
  if (i.sitio_code) return i.sitio_nombre ?? nombreSitio(i.sitio_code, nombres);
  if (!i.station_code) return null;
  return (
    nombres.estaciones?.find((e) => e.station_code === i.station_code)
      ?.station_name ?? i.station_code
  );
}

/** Si un equipo se usa donde está: «Midiendo NOx» o «Guardado». */
export type UsoEquipo =
  | { uso: "midiendo"; texto: string }
  | { uso: "guardado"; texto: string };

/**
 * Qué hace un equipo en su sitio (BAIRE-153): mide si tiene puesto, y está
 * guardado si está en una cabina sin puesto. Null donde no aplica: fuera de
 * una cabina (el service externo), sin ubicar, de baja, o una clase que no
 * mide (un calibrador no tiene puesto, así que no se sabe si se usa).
 */
export function usoDelEquipo(
  i: Pick<Instrumento, "station_code" | "measurement" | "mide" | "sitio_tipo">,
): UsoEquipo | null {
  if (i.station_code && i.measurement) {
    return {
      uso: "midiendo",
      texto: `Midiendo ${nombreEquipo(i.measurement)}`,
    };
  }
  if (i.mide && i.sitio_tipo === "cabina") {
    return { uso: "guardado", texto: "Guardado" };
  }
  return null;
}

const UNIDADES: Record<string, string> = { "ug/m3": "µg/m³" };

/** "0,5 ppb", "4,8 µg/m³": coma decimal y la unidad como se lee. */
function conUnidad(valor: number, unidad: string | null) {
  const numero = valor.toLocaleString("es-AR", { maximumFractionDigits: 3 });
  const u = unidad ?? "";
  return `${numero} ${UNIDADES[u] ?? u}`.trim();
}

/** "0,5 ppb", "4,8 µg/m³", o null si el modelo no tiene el dato. */
export function textoLimiteDeteccion(
  i: Pick<Instrumento, "limite_deteccion" | "limite_deteccion_unidad">,
) {
  if (i.limite_deteccion == null) return null;
  return conUnidad(i.limite_deteccion, i.limite_deteccion_unidad);
}

/** "50 ppm", "20.000 ppb", o null si no tiene rango configurado. */
export function textoRango(
  i: Pick<Instrumento, "rango_operativo" | "rango_unidad">,
) {
  if (i.rango_operativo == null) return null;
  return conUnidad(i.rango_operativo, i.rango_unidad);
}

/** Desde cuándo está donde está: el puesto si mide, si no el sitio. */
export function dondeDesde(i: Instrumento) {
  return i.instalado_desde ?? i.ubicado_desde;
}

/** Dónde quedó y en qué estado un equipo después de un movimiento. */
export type TrasMovimiento = {
  /** "La Boca · NOx", "CIFA (sin medir)", o null si quedó sin ubicar. */
  lugar: string | null;
  /** El código del estado, o null si todavía no tenía. */
  estado: string | null;
  /** Si este movimiento cambió el lugar o el estado (los demás se arrastran). */
  cambiaLugar: boolean;
  cambiaEstado: boolean;
};

/**
 * El recorrido de un equipo: aplica su log en orden y dice, para cada
 * movimiento vigente, dónde quedó y en qué estado. Las anulaciones y los
 * movimientos anulados no cuentan y no tienen entrada. Es la misma regla con
 * la que data arma v_estadia, v_ubicacion y v_estado desde el log
 * (`inventario.diferencias()` verifica que coincidan), así que la ficha no
 * necesita leer esas vistas aparte.
 */
export function recorridoDelEquipo(
  movimientos: Movimiento[],
  nombres: Nombres = {},
): Map<number, TrasMovimiento> {
  const enSitio = (codigo: string | null) => {
    if (!codigo) return null;
    const sitio = nombres.sitios?.find((s) => s.sitio_code === codigo);
    const nombre = sitio?.nombre ?? codigo;
    return sitio?.tipo === "cabina" ? `${nombre} (sin medir)` : nombre;
  };
  const vigentes = movimientos
    .filter((m) => m.tipo !== "anulacion" && !m.anulado && m.instante)
    .sort(
      (a, b) =>
        Date.parse(a.instante as string) - Date.parse(b.instante as string) ||
        a.movimiento_id - b.movimiento_id,
    );
  const recorrido = new Map<number, TrasMovimiento>();
  let lugar: string | null = null;
  let estado: string | null = null;
  for (const m of vigentes) {
    const antes = { lugar, estado };
    switch (m.tipo) {
      case "instalacion":
      case "mudanza":
        lugar = m.destino ? nombreLugar(m.destino, nombres.estaciones) : null;
        break;
      case "retiro":
      case "ubicacion":
        lugar = enSitio(m.destino_sitio);
        break;
      case "cambio_estado":
        estado = m.estado;
        break;
      case "baja":
        lugar = null;
        estado = m.estado ?? ESTADO_BAJA;
        break;
    }
    recorrido.set(m.movimiento_id, {
      lugar,
      estado,
      cambiaLugar: lugar !== antes.lugar,
      cambiaEstado: estado !== antes.estado,
    });
  }
  return recorrido;
}

// ---- Vistas ------------------------------------------------------------------------

/** Valor del filtro de ubicación para los equipos que no están en ningún sitio. */
export const SIN_UBICAR = "__sin_ubicar__";
/** Valor del filtro de estado para los equipos sin estado registrado. */
export const SIN_ESTADO = "__sin_estado__";

export type FiltroEquipos = {
  /** Busca en marca, modelo y número de serie, sin distinguir mayúsculas. */
  texto?: string;
  /** Un `sitio_code` (lo que está en ese sitio, mida o no) o `SIN_UBICAR`. */
  ubicacion?: string | null;
  /** Los que miden o los guardados en una cabina (`usoDelEquipo`). */
  uso?: UsoEquipo["uso"] | null;
  /**
   * Un estado o `SIN_ESTADO`. Sin filtro ("Todos") se ven todos, también los
   * dados de baja; "De baja" muestra solo esos.
   */
  estado?: string | null;
  clase?: string | null;
  /** "MARCA|MODELO", como lo arma el select. */
  modelo?: string | null;
};

/** Saca tildes y pasa a minúsculas: "Córdoba" y "cordoba" son la misma búsqueda. */
const normalizar = (s: string) =>
  s
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase();

function pasaEstado(i: Instrumento, estado?: string | null) {
  if (estado === SIN_ESTADO) return i.estado === null;
  if (estado) return i.estado === estado;
  return true;
}

export function filtrarInstrumentos<T extends Instrumento>(
  instrumentos: T[],
  f: FiltroEquipos,
): T[] {
  const palabras = normalizar(f.texto ?? "")
    .split(/\s+/)
    .filter(Boolean);
  return instrumentos.filter((i) => {
    if (f.ubicacion === SIN_UBICAR) {
      // Uno dado de baja tampoco tiene sitio, pero no está "sin ubicar": salió
      // del inventario.
      if (i.sitio_code !== null || i.estado === ESTADO_BAJA) return false;
    } else if (f.ubicacion && i.sitio_code !== f.ubicacion) return false;
    if (f.uso && usoDelEquipo(i)?.uso !== f.uso) return false;
    if (!pasaEstado(i, f.estado)) return false;
    if (f.clase && i.clase !== f.clase) return false;
    if (f.modelo && `${i.marca}|${i.modelo}` !== f.modelo) return false;
    if (palabras.length === 0) return true;
    const pajar = normalizar(`${i.marca} ${i.modelo} ${i.serie}`);
    return palabras.every((p) => pajar.includes(p));
  });
}

/**
 * Qué movimientos de lugar admite un equipo hoy. El estado y la baja van
 * aparte (en la ficha). Uno dado de baja no admite ninguno.
 */
export function movimientosPosibles(
  i: Instrumento,
): ("instalacion" | "mudanza" | "retiro" | "ubicacion")[] {
  if (i.estado === ESTADO_BAJA) return [];
  if (i.station_code !== null) return ["mudanza", "retiro"];
  return i.mide ? ["instalacion", "ubicacion"] : ["ubicacion"];
}
