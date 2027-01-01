import { plazoAlVencimiento } from "@/lib/inventario/cilindros/presentacion";
import type { LineaRepuesto, Movimiento } from "@/lib/inventario/models";
import { nombreDeSitio } from "@/lib/inventario/repuestos/presentacion";
import { tituloEquipo } from "@/lib/inventario/titulos";
import type {
  EstadoMantenimiento,
  Mantenimiento,
  RepuestoDelMantenimiento,
} from "./models";

// Cómo se muestra un mantenimiento (data V34). Nada se calcula acá que la base
// no diga ya: abierto, días, pendientes vienen de inventario.v_mantenimientos.

export function estadoDe(
  m: Pick<Mantenimiento, "abierto" | "anulado">,
): EstadoMantenimiento {
  if (m.anulado) return "anulado";
  return m.abierto ? "abierto" : "cerrado";
}

export const ETIQUETA_ESTADO: Record<EstadoMantenimiento, string> = {
  abierto: "Abierto",
  cerrado: "Cerrado",
  anulado: "Anulado",
};

/** Qué se mantuvo: el equipo («Teledyne T100u · N.º 123») o el sitio. */
export function queSeMantuvo(
  m: Pick<
    Mantenimiento,
    | "instrument_id"
    | "marca"
    | "modelo"
    | "serie"
    | "sitio_nombre"
    | "sitio_tipo"
  >,
): string {
  if (m.instrument_id !== null && m.marca && m.modelo) {
    return `${tituloEquipo({ marca: m.marca, modelo: m.modelo, serie: m.serie ?? "" })} · N.º ${m.serie}`;
  }
  return nombreDeSitio(m);
}

/** Dónde se hizo: el sitio, y el proveedor si lo hizo uno. */
export function dondeSeHizo(
  m: Pick<Mantenimiento, "sitio_nombre" | "sitio_tipo" | "proveedor">,
): string {
  const sitio = nombreDeSitio(m);
  return m.proveedor ? `${sitio} · ${m.proveedor}` : sitio;
}

const dias = (n: number) => `${n} ${n === 1 ? "día" : "días"}`;

/**
 * Cuánto lleva o cuánto duró, en días de Buenos Aires: «Lleva 12 días»,
 * «Desde hoy», «3 días», «En el día». Una configuración es un instante.
 */
export function textoDuracion(
  m: Pick<Mantenimiento, "abierto" | "anulado" | "dias" | "tipo">,
): string {
  if (m.tipo === "configuracion") return "En el momento";
  if (m.abierto && !m.anulado) return textoLleva(m.dias);
  return m.dias === 0 ? "En el día" : dias(m.dias);
}

// ---- Filtros del registro ----------------------------------------------------------

export const TODOS = "__todos__";

export type FiltroMantenimientos = {
  texto: string;
  tipo: string;
  sitio: string;
  estado: string;
};

export const FILTRO_INICIAL: FiltroMantenimientos = {
  texto: "",
  tipo: TODOS,
  sitio: TODOS,
  estado: TODOS,
};

const normalizar = (s: string) =>
  s
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase();

/** Filtra en el navegador: texto (equipo, sitio, proveedor, descripción, remito), tipo, sitio, estado. */
export function filtrarMantenimientos<T extends Mantenimiento>(
  lista: T[],
  f: FiltroMantenimientos,
): T[] {
  const texto = normalizar(f.texto.trim());
  return lista.filter((m) => {
    if (f.tipo !== TODOS && m.tipo !== f.tipo) return false;
    if (f.sitio !== TODOS && m.sitio_code !== f.sitio) return false;
    if (f.estado !== TODOS && estadoDe(m) !== f.estado) return false;
    if (!texto) return true;
    const donde = [
      queSeMantuvo(m),
      m.sitio_nombre,
      m.proveedor,
      m.descripcion,
      m.trabajo,
      m.remito,
      m.realizado_por,
      String(m.mantenimiento_id),
    ];
    return donde.some((s) => s && normalizar(s).includes(texto));
  });
}

// ---- Repuestos llevados ------------------------------------------------------------

/** Qué se hizo con lo llevado que queda pendiente: cuántos se usaron y cuántos vuelven, y a dónde. */
export type Resolucion = { usados: number; devueltos: number; sitio: string };

export const pendientesDe = (repuestos: RepuestoDelMantenimiento[]) =>
  repuestos.filter((r) => r.pendientes > 0);

/**
 * Las líneas de stock que resuelven lo pendiente: los usados se consumen en
 * el sitio del mantenimiento (donde están), los devueltos vuelven al sitio
 * elegido.
 */
export function lineasDeResolucion(
  pendientes: RepuestoDelMantenimiento[],
  resolucion: Record<number, Resolucion | undefined>,
  sitioDelMantenimiento: string,
): LineaRepuesto[] {
  const lineas: LineaRepuesto[] = [];
  for (const r of pendientes) {
    const x = resolucion[r.repuesto_id];
    if (!x) continue;
    if (x.usados > 0) {
      lineas.push({
        repuesto_id: r.repuesto_id,
        cantidad: x.usados,
        accion: "consumo",
        sitio: sitioDelMantenimiento,
      });
    }
    if (x.devueltos > 0 && x.sitio) {
      lineas.push({
        repuesto_id: r.repuesto_id,
        cantidad: x.devueltos,
        accion: "devolver",
        sitio: x.sitio,
      });
    }
  }
  return lineas;
}

/**
 * Lo que falta para resolver lo pendiente, o null: cada repuesto llevado
 * tiene que terminar usado o devuelto, y lo devuelto necesita a dónde.
 */
export function faltaResolver(
  pendientes: RepuestoDelMantenimiento[],
  resolucion: Record<number, Resolucion | undefined>,
): string | null {
  for (const r of pendientes) {
    const x = resolucion[r.repuesto_id] ?? {
      usados: 0,
      devueltos: 0,
      sitio: "",
    };
    if (x.usados + x.devueltos !== r.pendientes) {
      return `Del ${r.marca} ${r.numero_parte} quedan ${r.pendientes} llevados: indicá cuántos se usaron y cuántos volvieron (la suma tiene que dar ${r.pendientes}).`;
    }
    if (x.devueltos > 0 && !x.sitio) {
      return `Elegí a dónde volvió el ${r.marca} ${r.numero_parte}.`;
    }
  }
  return null;
}

/** Lo que se usó de lo llevado, al principio: lo común es que se haya usado todo. */
export function resolucionInicial(
  pendientes: RepuestoDelMantenimiento[],
  sitio: string,
): Record<number, Resolucion> {
  return Object.fromEntries(
    pendientes.map((r) => [
      r.repuesto_id,
      { usados: r.pendientes, devueltos: 0, sitio },
    ]),
  );
}

// ---- La historia de un equipo ------------------------------------------------------

export type EntradaHistoria =
  | { tipo: "movimiento"; movimiento: Movimiento }
  | { tipo: "mantenimiento"; mantenimiento: Mantenimiento };

/**
 * Movimientos y mantenimientos en una sola historia, del más nuevo al más
 * viejo. Los movimientos van en el orden del log; cada mantenimiento entra
 * arriba de la salida que lo abrió o, si no tiene, arriba del primer
 * movimiento que no sea posterior a su inicio (una anulación cuenta por
 * cuándo se registró: no tiene instante).
 */
export function historiaDelEquipo(
  movimientos: Movimiento[],
  mantenimientos: Mantenimiento[],
): EntradaHistoria[] {
  const cuando = (m: Movimiento) => Date.parse(m.instante ?? m.registrado_en);
  const porLugar = new Map<number, Mantenimiento[]>();
  const alFinal: Mantenimiento[] = [];
  // Del más viejo al más nuevo: el que se inserta después queda arriba.
  const ordenados = [...mantenimientos].sort(
    (a, b) =>
      Date.parse(a.inicio) - Date.parse(b.inicio) ||
      a.mantenimiento_id - b.mantenimiento_id,
  );
  for (const mant of ordenados) {
    const inicio = Date.parse(mant.inicio);
    const lugar =
      movimientos.find((m) => m.movimiento_id === mant.movimiento_salida_id) ??
      movimientos.find((m) => cuando(m) <= inicio);
    if (lugar) {
      porLugar.set(lugar.movimiento_id, [
        mant,
        ...(porLugar.get(lugar.movimiento_id) ?? []),
      ]);
    } else {
      alFinal.unshift(mant);
    }
  }
  const historia: EntradaHistoria[] = [];
  for (const m of movimientos) {
    for (const mant of porLugar.get(m.movimiento_id) ?? []) {
      historia.push({ tipo: "mantenimiento", mantenimiento: mant });
    }
    historia.push({ tipo: "movimiento", movimiento: m });
  }
  for (const mant of alFinal) {
    historia.push({ tipo: "mantenimiento", mantenimiento: mant });
  }
  return historia;
}

/**
 * El mantenimiento que muestra la ficha de un equipo: el abierto, si hay uno; si
 * no, el que empezó último. Los anulados no cuentan.
 */
export function ultimoMantenimiento(
  mantenimientos: Mantenimiento[],
): Mantenimiento | null {
  const vigentes = mantenimientos
    .filter((m) => !m.anulado)
    .sort((a, b) => Date.parse(b.inicio) - Date.parse(a.inicio));
  return vigentes.find((m) => m.abierto) ?? vigentes[0] ?? null;
}

// ---- Lo que está afuera ------------------------------------------------------------

const diaBuenosAires = (d: Date) =>
  new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Argentina/Buenos_Aires",
  }).format(d);

/** Días de Buenos Aires desde una fecha hasta hoy (0: hoy). */
export function diasDesde(iso: string, ahora = new Date()): number {
  return Math.round(
    (Date.parse(diaBuenosAires(ahora)) -
      Date.parse(diaBuenosAires(new Date(iso)))) /
      86_400_000,
  );
}

/**
 * Hace cuánto fue: «hoy», «ayer», «hace 12 días», «hace 1 año y 2 meses». Con
 * la misma cuenta que el vencimiento de un cilindro: en días hasta los dos
 * meses, después en meses y años enteros, sin redondear para arriba.
 */
export function textoHace(iso: string, ahora = new Date()): string {
  const n = diasDesde(iso, ahora);
  if (n === 0) return "hoy";
  if (n === 1) return "ayer";
  const lapso = plazoAlVencimiento({
    dias_para_vencer: -n,
    vence_el: diaBuenosAires(new Date(iso)),
  });
  return `hace ${lapso}`;
}

/** «Desde hoy», «Lleva 1 día», «Lleva 40 días». */
export function textoLleva(n: number): string {
  return n === 0 ? "Desde hoy" : `Lleva ${dias(n)}`;
}
