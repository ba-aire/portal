import type {
  MovimientoStock,
  Repuesto,
  StockEnSitio,
  TipoEnLibro,
} from "./models";

// Lo que la vista de Repuestos necesita para mostrar y armar pedidos, sin
// React: se prueba aparte.

export const ETIQUETA_TIPO_STOCK: Record<TipoEnLibro, string> = {
  ingreso: "Ingreso",
  traslado: "Traslado",
  consumo: "Consumo",
  ajuste: "Ajuste",
  anulacion: "Anulación",
};

/** "2", "1,5": coma decimal, sin ceros de más. */
export function formatearCantidad(n: number) {
  return n.toLocaleString("es-AR", { maximumFractionDigits: 3 });
}

/**
 * La unidad en plural cuando hace falta: "1 rollo", "2 rollos", "3 unidades",
 * "2 cajas". Una abreviatura ("m", "kg", "u.") o una palabra terminada en s
 * quedan igual.
 */
export function conUnidad(n: number, unidad: string) {
  const u = unidad.trim();
  // Una palabra que no termina en s (ya en plural, o "gas"): se pluraliza.
  const palabra = /^[a-záéíóúñ]{3,}$/i.test(u) && !/s$/i.test(u);
  const plural =
    n === 1 || !palabra ? u : /[aeiouáéíóú]$/i.test(u) ? `${u}s` : `${u}es`;
  return `${formatearCantidad(n)} ${plural}`;
}

/** "Cabina La Boca", "Service externo": como se elige un sitio. */
export function nombreDeSitio(s: { sitio_nombre: string; sitio_tipo: string }) {
  return s.sitio_tipo === "cabina"
    ? `Estación ${s.sitio_nombre}`
    : s.sitio_nombre;
}

/** Lo que hay en un sitio, o 0. */
export function stockEn(r: Pick<Repuesto, "stock">, sitio: string) {
  return r.stock.find((s) => s.sitio_code === sitio)?.cantidad ?? 0;
}

/** De dónde se puede trasladar: los sitios con stock (también uno inactivo). */
export function origenesDeTraslado(r: Pick<Repuesto, "stock">): StockEnSitio[] {
  return r.stock.filter((s) => s.cantidad > 0);
}

/**
 * Qué hizo un movimiento, en una línea: "en La Boca, de Distribuidora X",
 * "La Boca → CIFA", "en CIFA: había 1 menos".
 */
export function detalleMovimientoStock(m: MovimientoStock, unidad: string) {
  const origen = m.origen_sitio_nombre ?? m.origen_sitio_code;
  const destino = m.destino_sitio_nombre ?? m.destino_sitio_code;
  const cuanto = m.cantidad === null ? "" : conUnidad(m.cantidad, unidad);
  switch (m.tipo) {
    case "ingreso":
      return [`${cuanto} en ${destino}`, m.proveedor && `de ${m.proveedor}`]
        .filter(Boolean)
        .join(", ");
    case "traslado":
      return `${cuanto}, ${origen} → ${destino}`;
    case "consumo":
      return `${cuanto} de ${origen}`;
    case "ajuste":
      // Un ajuste con destino encontró de más; con origen, de menos.
      return destino
        ? `en ${destino}: el conteo encontró ${cuanto} de más`
        : `en ${origen}: el conteo encontró ${cuanto} de menos`;
    case "anulacion":
      return `anula el #${m.anula_a}`;
  }
}

/**
 * Lo que el movimiento cambió en cada sitio: "+2 La Boca", "−1 CIFA". Una
 * anulación o un movimiento anulado no cambian nada.
 */
export function efectoMovimientoStock(
  m: MovimientoStock,
): { sitio: string; delta: number }[] {
  if (m.tipo === "anulacion" || m.anulado || m.cantidad === null) return [];
  const efecto: { sitio: string; delta: number }[] = [];
  const origen = m.origen_sitio_nombre ?? m.origen_sitio_code;
  const destino = m.destino_sitio_nombre ?? m.destino_sitio_code;
  if (origen) efecto.push({ sitio: origen, delta: -m.cantidad });
  if (destino) efecto.push({ sitio: destino, delta: m.cantidad });
  return efecto;
}

// ---- Filtros ---------------------------------------------------------------------

/** El filtro de modelo: un model_id, o los genéricos (sin modelo). */
export const GENERICOS = "__genericos__";

export const STOCK_FILTRO = [
  { valor: "todos", texto: "Todos" },
  { valor: "con_stock", texto: "Con stock" },
  { valor: "sin_stock", texto: "Sin stock" },
] as const;
export type StockFiltro = (typeof STOCK_FILTRO)[number]["valor"];

export type FiltroRepuestos = {
  texto: string;
  /**
   * Un model_id (como texto), GENERICOS, o null. Un modelo trae también los
   * genéricos: sirven en cualquier equipo.
   */
  modelo: string | null;
  /** Solo los que tienen stock en ese sitio. */
  sitio: string | null;
  stock: StockFiltro;
};

const plano = (s: string) =>
  s
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase();

/** Filtra en el navegador. El texto busca en marca, número de parte y descripción. */
export function filtrarRepuestos<T extends Repuesto>(
  repuestos: T[],
  f: FiltroRepuestos,
): T[] {
  const texto = plano(f.texto.trim());
  const id = f.modelo && f.modelo !== GENERICOS ? Number(f.modelo) : null;
  return repuestos.filter((r) => {
    if (f.modelo === GENERICOS && r.model_ids.length > 0) return false;
    if (id !== null && r.model_ids.length > 0 && !r.model_ids.includes(id)) {
      return false;
    }
    if (f.sitio !== null && stockEn(r, f.sitio) <= 0) return false;
    if (f.stock === "con_stock" && r.cantidad_total <= 0) return false;
    if (f.stock === "sin_stock" && r.cantidad_total > 0) return false;
    return (
      texto === "" ||
      plano(`${r.marca} ${r.numero_parte} ${r.descripcion}`).includes(texto)
    );
  });
}
