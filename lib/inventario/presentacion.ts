import { nombreEquipo } from "@/lib/revision/presentacion";
import {
  type CatalogoInventario,
  ESTADO_BAJA,
  ESTADOS_CON_CONTAMINANTE,
  ESTADOS_ELEGIBLES,
  type EstadoElegible,
  type Instrumento,
  type Movimiento,
  type Puesto,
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

/** El día de un instante en Buenos Aires, sin la hora: "29/08/2026". */
export function fechaBuenosAires(iso: string) {
  return new Date(iso).toLocaleDateString("es-AR", {
    timeZone: "America/Argentina/Buenos_Aires",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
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

// Lo que la base escribió en el log. Desde data V32 el usuario solo «cambia el
// estado», y la base lo escribe como instalación, mudanza, retiro o traslado
// según de dónde venga el equipo: la historia muestra eso, que dice qué pasó
// en la cabina. «Cambio de estado» son los declarados antes de V32.
export const ETIQUETA_TIPO: Record<TipoEnLog, string> = {
  alta: "Alta",
  instalacion: "Instalación",
  mudanza: "Mudanza",
  retiro: "Retiro",
  // `ubicacion` en la base: de un sitio a otro sin puesto.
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

/** El nombre de una estación: "Catalinas", o el código si no está en el catálogo. */
function nombreEstacion(
  codigo: string,
  estaciones: { station_code: string; station_name: string }[] = [],
) {
  return (
    estaciones.find((e) => e.station_code === codigo)?.station_name ?? codigo
  );
}

/**
 * Un puesto en palabras: "Catalinas · NOx" si publica, "Catalinas · O3, a
 * prueba", "Catalinas, en uso" (un calibrador, sin contaminante).
 */
export function nombrePuesto(
  p: Puesto,
  estaciones: { station_code: string; station_name: string }[] = [],
) {
  const estacion = nombreEstacion(p.station_code, estaciones);
  if (p.rol === "uso" || !p.measurement) return `${estacion}, en uso`;
  const lugar = `${estacion} · ${nombreEquipo(p.measurement)}`;
  return p.rol === "prueba" ? `${lugar}, a prueba` : lugar;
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

/** "Laboratorio CIFA", o el código si no está en el catálogo. */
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
 * El estado como se lee en la tabla y la ficha (BAIRE-155): su nombre,
 * «Midiendo», «A prueba», «En uso», «Fuera de servicio», «En
 * mantenimiento», «De baja». Sin el contaminante: casi todos los analizadores
 * miden uno solo, el que dice su modelo, y el puesto ya lo nombra la ubicación
 * y la historia. Null si no tiene estado.
 */
export function textoEstado(
  e: { estado: string | null },
  nombres: Nombres = {},
) {
  return e.estado ? nombreEstado(e.estado, nombres) : null;
}

/** "con Service Sur": el proveedor de mantenimiento con el que quedó (data V32). */
function conProveedor(m: Pick<Movimiento, "proveedor">) {
  return m.proveedor ? `con ${m.proveedor}` : null;
}

/** "por el recambio #12": el movimiento del que entró a su puesto. */
function recambio(m: Movimiento) {
  return m.provocado_por ? `por el recambio #${m.provocado_por}` : null;
}

/**
 * Qué hizo un movimiento, en una línea: "Catalinas · NOx → Córdoba · NOx".
 * Una anulación dice a cuál anuló; un alta, su configuración.
 */
export function detalleMovimiento(m: Movimiento, nombres: Nombres = {}) {
  return [detalleDelTipo(m, nombres), montaje(m)].filter(Boolean).join(", ");
}

/**
 * Una bomba (data V34): en qué equipo quedó montada, o de cuál se desmontó.
 * Un movimiento viejo, sin esas columnas, no dice nada.
 */
function montaje(
  m: Partial<Pick<Movimiento, "origen_montado_en" | "destino_montado_en">>,
) {
  if (m.destino_montado_en) return `montada en el ${m.destino_montado_en}`;
  if (m.origen_montado_en) return `desmontada del ${m.origen_montado_en}`;
  return null;
}

function detalleDelTipo(m: Movimiento, nombres: Nombres) {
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
      return m.destino ? `en ${nombrePuesto(m.destino, estaciones)}` : "";
    case "retiro": {
      const de = m.origen ? `de ${nombrePuesto(m.origen, estaciones)}` : "";
      // Sin destino: un retiro de antes de V23, que no dijo a dónde fue.
      const a =
        m.destino_sitio === null
          ? "sin destino registrado"
          : m.destino_sitio === m.origen_sitio
            ? "queda en la estación, sin puesto"
            : `a ${sitio(m.destino_sitio)}`;
      return [de, a, conProveedor(m), recambio(m)].filter(Boolean).join(", ");
    }
    case "mudanza":
      return m.origen && m.destino
        ? [
            `${nombrePuesto(m.origen, estaciones)} → ${nombrePuesto(m.destino, estaciones)}`,
            recambio(m),
          ]
            .filter(Boolean)
            .join(", ")
        : "";
    case "ubicacion": {
      // El mismo sitio: solo cambió el proveedor de mantenimiento (data V32).
      if (m.origen_sitio && m.origen_sitio === m.destino_sitio) {
        return `en ${sitio(m.destino_sitio)}, ahora ${conProveedor(m) ?? "sin proveedor"}`;
      }
      const camino = m.origen_sitio
        ? `${sitio(m.origen_sitio)} → ${sitio(m.destino_sitio)}`
        : `a ${sitio(m.destino_sitio)}`;
      return [camino, conProveedor(m)].filter(Boolean).join(", ");
    }
    case "cambio_estado":
      // Declarado antes de data V32: se muestra como se registró.
      return m.estado ? `declarado ${nombreEstado(m.estado, nombres)}` : "";
    case "baja":
      return m.origen_sitio ? `estaba en ${sitio(m.origen_sitio)}` : "";
    case "anulacion":
      return `anula el #${m.anula_a}`;
  }
}

/**
 * El sitio de un equipo, sin el puesto: "La Boca", "Service externo", o null
 * si no está ubicado. Es la columna Ubicación; qué hace ahí lo dice el estado
 * («Midiendo NOx», BAIRE-155). Un movimiento de V22 no tiene sitio: el de un
 * equipo instalado es la cabina de su estación.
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

/**
 * El proveedor de mantenimiento que tiene hoy al equipo (data V32), o null: va
 * debajo de su sitio en la tabla y en la ficha. La base lo da solo mientras
 * está en mantenimiento.
 */
export function proveedorDelEquipo(
  i: Pick<Instrumento, "estado" | "proveedor">,
) {
  return i.estado === "en_mantenimiento" ? i.proveedor : null;
}

/**
 * Desde cuándo está en el sitio de `sitioDelEquipo`, o null si no está en
 * ninguno: la fecha de la Ubicación, no la del puesto ni la del estado. Uno
 * instalado con un movimiento de V22, sin sitio, está en su cabina desde que
 * se instaló.
 */
export function ubicadoDesde(
  i: Pick<
    Instrumento,
    "sitio_code" | "ubicado_desde" | "station_code" | "instalado_desde"
  >,
) {
  if (i.sitio_code) return i.ubicado_desde;
  return i.station_code ? i.instalado_desde : null;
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

/** Dónde quedó y en qué estado un equipo después de un movimiento. */
export type TrasMovimiento = {
  /** El sitio: "La Boca", "Laboratorio", o null si quedó sin ubicar. */
  sitio: string | null;
  /** El estado como se lee («Midiendo NOx»), o null si no tenía. */
  estado: string | null;
  /** El código del estado (de_baja, midiendo...), o null. */
  estadoCodigo: string | null;
  /** Si este movimiento cambió el sitio o el estado (los demás se arrastran). */
  cambiaSitio: boolean;
  cambiaEstado: boolean;
};

/**
 * El recorrido de un equipo: para cada movimiento vigente, en qué sitio quedó y
 * en qué estado. El estado es el que deduce la base (`estado_resultante` de
 * v_movimiento, data V32); el sitio sale de aplicar el log en orden, con la misma regla con la que data
 * arma v_ubicacion. Las anulaciones y los movimientos anulados no cuentan y no
 * tienen entrada. Un cambio de estado de antes de V32 no mueve al equipo: su
 * fila muestra el estado deducido, y el declarado queda en el detalle.
 */
export function recorridoDelEquipo(
  movimientos: Movimiento[],
  nombres: Nombres = {},
): Map<number, TrasMovimiento> {
  const deSitio = (codigo: string | null) =>
    codigo ? nombreSitio(codigo, nombres) : null;
  // Un movimiento de V22 no tiene sitio: el de un puesto es la cabina de su
  // estación.
  const dePuesto = (p: Puesto) =>
    nombres.sitios?.find((s) => s.station_code === p.station_code)?.nombre ??
    nombreEstacion(p.station_code, nombres.estaciones);
  const vigentes = movimientos
    .filter((m) => m.tipo !== "anulacion" && !m.anulado && m.instante)
    .sort(
      (a, b) =>
        Date.parse(a.instante as string) - Date.parse(b.instante as string) ||
        a.movimiento_id - b.movimiento_id,
    );
  const recorrido = new Map<number, TrasMovimiento>();
  let sitio: string | null = null;
  let estado: string | null = null;
  for (const m of vigentes) {
    const antes = { sitio, estado };
    switch (m.tipo) {
      case "instalacion":
      case "mudanza":
        sitio = m.destino_sitio
          ? deSitio(m.destino_sitio)
          : m.destino
            ? dePuesto(m.destino)
            : null;
        break;
      case "retiro":
      case "ubicacion":
        sitio = deSitio(m.destino_sitio);
        break;
      case "baja":
        sitio = null;
        break;
    }
    const codigo =
      m.estado_resultante ?? (m.tipo === "baja" ? ESTADO_BAJA : null);
    estado = textoEstado({ estado: codigo }, nombres);
    recorrido.set(m.movimiento_id, {
      sitio,
      estado,
      estadoCodigo: codigo,
      cambiaSitio: sitio !== antes.sitio,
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
  /**
   * Un `sitio_code` (lo que está en ese sitio, mida o no), un sitio con su
   * proveedor de mantenimiento (`valorUbicacion`) o `SIN_UBICAR`.
   */
  ubicacion?: string | null;
  /**
   * Un estado o `SIN_ESTADO`. Sin filtro ("Todos") se ven todos, también los
   * dados de baja; "De baja" muestra solo esos.
   */
  estado?: string | null;
  clase?: string | null;
  marca?: string | null;
  /** "MARCA|MODELO", como lo arma el select: el mismo modelo de otra marca es otro. */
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

// Los códigos de sitio son [a-z0-9_]: la barra no aparece en ninguno.
const SEPARADOR_PROVEEDOR = "|";
const proveedorIdDe = (i: Instrumento) =>
  i.estado === "en_mantenimiento" ? i.proveedor_id : null;

/** El valor del filtro de ubicación: un sitio, o un sitio con su proveedor. */
export function valorUbicacion(sitio: string, proveedor_id?: number | null) {
  return proveedor_id ? `${sitio}${SEPARADOR_PROVEEDOR}${proveedor_id}` : sitio;
}

/**
 * Las opciones del filtro de ubicación: los sitios activos («Estación La
 * Boca», «Laboratorio CIFA»...) y, debajo de cada sitio de mantenimiento, los
 * proveedores que tienen hoy algún equipo ahí («Service externo · Service
 * Sur»), para seguir qué tiene cada uno. Al final, «Sin ubicar».
 */
export function opcionesUbicacion(
  sitios: Sitio[],
  instrumentos: Instrumento[],
): { valor: string; texto: string }[] {
  const opciones: { valor: string; texto: string }[] = [];
  for (const s of sitiosActivos(sitios)) {
    const nombre = s.tipo === "cabina" ? `Estación ${s.nombre}` : s.nombre;
    opciones.push({ valor: s.sitio_code, texto: nombre });
    const proveedores = new Map<number, string>();
    for (const i of instrumentos) {
      const id = proveedorIdDe(i);
      if (id && i.sitio_code === s.sitio_code && i.proveedor) {
        proveedores.set(id, i.proveedor);
      }
    }
    for (const [id, proveedor] of [...proveedores].sort((a, b) =>
      a[1].localeCompare(b[1], "es"),
    )) {
      opciones.push({
        valor: valorUbicacion(s.sitio_code, id),
        texto: `${nombre} · ${proveedor}`,
      });
    }
  }
  opciones.push({ valor: SIN_UBICAR, texto: "Sin ubicar" });
  return opciones;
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
    } else if (f.ubicacion) {
      const [sitio, proveedor] = f.ubicacion.split(SEPARADOR_PROVEEDOR);
      if (i.sitio_code !== sitio) return false;
      if (proveedor && String(proveedorIdDe(i)) !== proveedor) return false;
    }
    if (!pasaEstado(i, f.estado)) return false;
    if (f.clase && i.clase !== f.clase) return false;
    if (f.marca && i.marca !== f.marca) return false;
    if (f.modelo && `${i.marca}|${i.modelo}` !== f.modelo) return false;
    if (palabras.length === 0) return true;
    const pajar = normalizar(`${i.marca} ${i.modelo} ${i.serie}`);
    return palabras.every((p) => pajar.includes(p));
  });
}

/**
 * A qué estados puede pasar un equipo hoy con «Cambiar ubicación o estado» (BAIRE-155):
 * midiendo y a prueba si su clase mide, en uso si no (calibradores,
 * generadores de aire cero); fuera de servicio y en mantenimiento, todos. El
 * mismo estado también se ofrece: cambia el lugar (midiendo en otra cabina, del
 * laboratorio al service). Uno dado de baja no admite ninguno.
 */
export function estadosPosibles(
  i: Pick<Instrumento, "estado" | "mide">,
): EstadoElegible[] {
  if (i.estado === ESTADO_BAJA) return [];
  return ESTADOS_ELEGIBLES.filter((e) =>
    e === "midiendo" || e === "en_prueba"
      ? i.mide
      : e === "en_uso"
        ? !i.mide
        : true,
  );
}

/** Si el estado pide contaminante (midiendo, a prueba). */
/**
 * Qué contaminantes puede medir un equipo: los de su modelo (data V32,
 * `dim.models.measurements`), o todos si el modelo no lo tiene relevado. Casi
 * siempre uno, y entonces el formulario no pregunta; los de material
 * particulado, pm10 o pm25.
 */
export function contaminantesDelEquipo(
  instrumento: Pick<Instrumento, "marca" | "modelo">,
  catalogo: Pick<CatalogoInventario, "modelos" | "measurements">,
): string[] {
  const modelo = catalogo.modelos.find(
    (m) => m.marca === instrumento.marca && m.modelo === instrumento.modelo,
  );
  return modelo?.measurements ?? catalogo.measurements;
}

/**
 * El contaminante con que arranca el formulario: el de su puesto si el modelo
 * lo admite, o el único que mide; si no, ninguno (que elija).
 */
export function contaminanteInicial(
  actual: string | null,
  opciones: string[],
): string {
  if (actual && opciones.includes(actual)) return actual;
  return opciones.length === 1 ? opciones[0] : "";
}

export function pideContaminante(estado: string) {
  return ESTADOS_CON_CONTAMINANTE.includes(estado);
}

/**
 * Dónde puede quedar un equipo en un estado: en mantenimiento, el laboratorio
 * o el service externo; los demás, una estación. Solo los sitios activos. Si el
 * estado no lleva contaminante y es el que ya tiene, sin su sitio actual: no
 * sería un cambio. En mantenimiento sí se ofrece: puede cambiar el proveedor
 * sin moverse (data V32).
 */
export function sitiosParaEstado(
  estado: string,
  sitios: Sitio[],
  actual?: Pick<Instrumento, "estado" | "sitio_code">,
): Sitio[] {
  const salvo =
    actual &&
    actual.estado === estado &&
    !pideContaminante(estado) &&
    estado !== "en_mantenimiento"
      ? actual.sitio_code
      : null;
  return sitiosActivos(sitios, salvo).filter((s) =>
    estado === "en_mantenimiento" ? s.tipo !== "cabina" : s.tipo === "cabina",
  );
}

/**
 * Quién mide hoy en el puesto que publica de esa cabina y ese contaminante, sin
 * contar a `salvo`: el que sale en un recambio. Null si está libre.
 */
export function ocupanteDelPuesto<T extends Instrumento>(
  instrumentos: T[],
  station_code: string | null,
  measurement: string | null,
  salvo: number,
): T | null {
  if (!station_code || !measurement) return null;
  return (
    instrumentos.find(
      (i) =>
        i.instrument_id !== salvo &&
        i.rol === "publica" &&
        i.station_code === station_code &&
        i.measurement === measurement,
    ) ?? null
  );
}
