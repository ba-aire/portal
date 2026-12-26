import type { Sitio } from "../models";
import {
  CAMPOS_EDITABLES_CILINDRO,
  type CampoEditableCilindro,
  type Cilindro,
  type MovimientoCilindro,
  type TipoEnLogCilindro,
  type TipoMovimientoCilindro,
  VENCE_PRONTO_DIAS,
} from "./models";

// Lo que la vista de Cilindros necesita para mostrar y armar pedidos, sin
// React: se prueba aparte.

export const ETIQUETA_TIPO_CILINDRO: Record<TipoEnLogCilindro, string> = {
  alta: "Alta",
  traslado: "Traslado",
  conexion: "Conexión",
  desconexion: "Desconexión",
  baja: "Baja",
  anulacion: "Anulación",
  edicion: "Edición de datos",
};

/** "01/03/2027": una fecha del certificado (AAAA-MM-DD), sin hora ni zona. */
export function formatearFecha(fecha: string) {
  const [a, m, d] = fecha.split("-");
  return `${d}/${m}/${a}`;
}

/** "3.998", "0,5": coma decimal, sin ceros de más. */
export function textoNumero(n: number) {
  return n.toLocaleString("es-AR", { maximumFractionDigits: 3 });
}

/** "40,1 ppm": coma decimal, sin ceros de más. */
export function textoConcentracion(
  c: Pick<Cilindro, "concentracion" | "unidad">,
) {
  return `${textoNumero(c.concentracion)} ${c.unidad}`;
}

/**
 * "3.998 ppm ± 0,5 %": la concentración certificada con su incertidumbre. Un
 * cilindro dado de alta antes de data V33 no la tiene: queda sin el «±».
 */
export function textoCertificado(
  c: Pick<Cilindro, "concentracion" | "unidad" | "incertidumbre">,
) {
  const base = textoConcentracion(c);
  return c.incertidumbre === null
    ? base
    : `${base} ± ${textoNumero(c.incertidumbre)} %`;
}

/**
 * El NOx de un cilindro de NO: "80,3 ppm ± 1,4 %", o "80,3 ppm, de referencia"
 * si el certificado no le da incertidumbre. Null si no tiene.
 */
export function textoNox(
  c: Pick<Cilindro, "nox_concentracion" | "nox_incertidumbre" | "unidad">,
) {
  if (c.nox_concentracion === null) return null;
  const base = `${textoNumero(c.nox_concentracion)} ${c.unidad}`;
  return c.nox_incertidumbre === null
    ? `${base}, de referencia`
    : `${base} ± ${textoNumero(c.nox_incertidumbre)} %`;
}

/** "2.215 psig", "83,4 ft³", o null si el dato falta. */
export function conMedida(n: number | null, unidad: string) {
  return n === null ? null : `${textoNumero(n)} ${unidad}`;
}

export type Vigencia = "vencido" | "vence_pronto" | "vigente";

/**
 * Cómo está el certificado hoy: vencido, próximo a vencer (dentro de
 * VENCE_PRONTO_DIAS, un año) o vigente. El día de vencimiento todavía vale (la base
 * deja conectarlo ese día).
 */
export function vigencia(c: Pick<Cilindro, "dias_para_vencer">): Vigencia {
  if (c.dias_para_vencer < 0) return "vencido";
  if (c.dias_para_vencer <= VENCE_PRONTO_DIAS) return "vence_pronto";
  return "vigente";
}

const plural = (n: number, uno: string, varios: string) =>
  `${n} ${n === 1 ? uno : varios}`;

/** Meses de calendario enteros entre dos fechas (`desde` ≤ `hasta`). */
function mesesEntre(desde: Date, hasta: Date) {
  const meses =
    (hasta.getUTCFullYear() - desde.getUTCFullYear()) * 12 +
    hasta.getUTCMonth() -
    desde.getUTCMonth();
  return hasta.getUTCDate() < desde.getUTCDate() ? meses - 1 : meses;
}

/**
 * Cuánto falta para el vencimiento, o cuánto pasó, en palabras: «45 días»,
 * «3 meses», «1 año y 2 meses». En días mientras no lleguen a dos meses de
 * calendario («1 mes» diría poco de 59 días); después en meses y años enteros,
 * sin redondear para arriba:
 * nunca dice que falta más de lo que falta. Hoy sale de la vista
 * (`dias_para_vencer` cuenta días de Buenos Aires), no del reloj del navegador.
 */
export function plazoAlVencimiento(
  c: Pick<Cilindro, "dias_para_vencer" | "vence_el">,
) {
  const n = Math.abs(c.dias_para_vencer);
  const vence = new Date(`${c.vence_el}T00:00:00Z`);
  const hoy = new Date(vence.getTime() - c.dias_para_vencer * 86_400_000);
  const meses =
    c.dias_para_vencer > 0 ? mesesEntre(hoy, vence) : mesesEntre(vence, hoy);
  if (meses < 2) return plural(n, "día", "días");
  const anios = Math.floor(meses / 12);
  const resto = meses % 12;
  if (anios === 0) return plural(meses, "mes", "meses");
  const a = plural(anios, "año", "años");
  return resto === 0 ? a : `${a} y ${plural(resto, "mes", "meses")}`;
}

/**
 * La segunda línea del vencimiento, debajo de la fecha: «En 1 año y 2 meses»,
 * «En 45 días», «Vence hoy», «Vence mañana», «Venció ayer», «Venció hace 4
 * meses». Lo vencido lo dice el texto, no solo el color.
 */
export function textoPlazo(c: Pick<Cilindro, "dias_para_vencer" | "vence_el">) {
  const n = c.dias_para_vencer;
  if (n === 0) return "Vence hoy";
  if (n === 1) return "Vence mañana";
  if (n === -1) return "Venció ayer";
  return n > 0
    ? `En ${plazoAlVencimiento(c)}`
    : `Venció hace ${plazoAlVencimiento(c)}`;
}

/**
 * El chip de la ficha, al lado del título: «Vigente», «Vence en 3 meses»,
 * «Vence hoy» o «Vencido». La fecha y el plazo exactos están en «Vence el».
 */
export function textoVigencia(
  c: Pick<Cilindro, "dias_para_vencer" | "vence_el">,
) {
  const n = c.dias_para_vencer;
  if (n < 0) return "Vencido";
  if (n === 0) return "Vence hoy";
  if (n === 1) return "Vence mañana";
  if (n <= VENCE_PRONTO_DIAS) return `Vence en ${plazoAlVencimiento(c)}`;
  return "Vigente";
}

/** Cómo se nombra cada vigencia: en el filtro y para lectores de pantalla. */
export const ETIQUETA_VIGENCIA: Record<Vigencia, string> = {
  vigente: "Vigente",
  vence_pronto: "Próximo a vencer",
  vencido: "Vencido",
};

/** Si un cilindro se usa donde está: conectado como patrón, o guardado. */
export type UsoCilindro = "conectado" | "guardado";

export const ETIQUETA_USO_CILINDRO: Record<UsoCilindro, string> = {
  conectado: "Conectado",
  guardado: "Guardado",
};

/**
 * Qué hace un cilindro en su sitio (BAIRE-153): conectado al analizador de la
 * cabina, o guardado en una cabina sin conectar. Null donde no aplica: de baja
 * o fuera de una cabina (el service externo), donde no se conecta.
 */
export function usoDelCilindro(
  c: Pick<Cilindro, "de_baja" | "en_uso" | "sitio_tipo">,
): UsoCilindro | null {
  if (c.de_baja) return null;
  if (c.en_uso) return "conectado";
  return c.sitio_tipo === "cabina" ? "guardado" : null;
}

/**
 * Qué se le puede registrar hoy a un cilindro. Uno de baja, nada (se anula la
 * baja desde su historia). Conectar, solo en una cabina y si no está
 * conectado; la base decide además si el certificado vale ese día.
 */
export function movimientosPosiblesCilindro(
  c: Pick<Cilindro, "de_baja" | "en_uso" | "sitio_tipo">,
): TipoMovimientoCilindro[] {
  if (c.de_baja) return [];
  const tipos: TipoMovimientoCilindro[] = [];
  if (c.en_uso) tipos.push("desconexion");
  else if (c.sitio_tipo === "cabina") tipos.push("conexion");
  tipos.push("traslado", "baja");
  return tipos;
}

/** "Cabina La Boca", "Service externo": como se elige un destino. */
export function nombreDestino(s: Pick<Sitio, "nombre" | "tipo">) {
  return s.tipo === "cabina" ? `Estación ${s.nombre}` : s.nombre;
}

/**
 * Qué hizo un movimiento, en una línea: "La Boca → CIFA, se desconectó",
 * "en La Boca, desconectó al DEV-CO-0001".
 */
export function detalleMovimientoCilindro(m: MovimientoCilindro) {
  const origen = m.origen_sitio_nombre ?? m.origen_sitio_code;
  const destino = m.destino_sitio_nombre ?? m.destino_sitio_code;
  const desconecto = m.desconecta ? "se desconectó" : null;
  const partes = (...p: (string | null)[]) => p.filter(Boolean).join(", ");
  switch (m.tipo) {
    case "alta":
      return destino ? `en ${destino}` : "";
    case "traslado":
      return partes(`${origen ?? "?"} → ${destino ?? "?"}`, desconecto);
    case "conexion":
      return partes(
        destino ? `en ${destino}` : null,
        m.reemplaza_a ? `desconectó al ${m.reemplaza_a}` : null,
      );
    case "desconexion":
      return partes(
        destino ? `en ${destino}` : null,
        m.reemplazado_por ? `lo reemplazó el ${m.reemplazado_por}` : null,
      );
    case "baja":
      return partes(origen ? `estaba en ${origen}` : null, desconecto);
    case "anulacion":
      return `anula el #${m.anula_a}`;
    case "edicion":
      return cambiosDeEdicion(m)
        .map((c) => `${c.campo}: ${c.antes} → ${c.despues}`)
        .join("; ");
  }
}

/** Cómo se llama cada dato en la ficha, para decir qué cambió una edición. */
export const ETIQUETA_CAMPO_CILINDRO: Record<CampoEditableCilindro, string> = {
  numero_cilindro: "Número",
  concentracion: "Concentración",
  unidad: "Unidad",
  incertidumbre: "Incertidumbre",
  nox_concentracion: "NOx",
  nox_incertidumbre: "Incertidumbre del NOx",
  certificado: "Certificado",
  certificado_el: "Certificado el",
  vence_el: "Vence el",
  proveedor: "Proveedor",
  fabricante: "Fabricante",
  valvula_cga: "Válvula",
  presion_llenado_psig: "Presión de llenado",
  presion_minima_psig: "Presión mínima de uso",
  volumen_ft3: "Volumen",
  numero_parte: "Número de parte",
};

const UNIDAD_CAMPO: Partial<Record<CampoEditableCilindro, string>> = {
  incertidumbre: "%",
  nox_incertidumbre: "%",
  presion_llenado_psig: "psig",
  presion_minima_psig: "psig",
  volumen_ft3: "ft³",
};

/** Un valor de `cambios` como se lee: «—» si no había, fechas y números a la española. */
function valorDeCampo(campo: CampoEditableCilindro, v: string | number | null) {
  if (v === null || v === "") return "—";
  if (typeof v === "number") {
    const u = UNIDAD_CAMPO[campo];
    return u ? `${textoNumero(v)} ${u}` : textoNumero(v);
  }
  if (campo === "certificado_el" || campo === "vence_el") {
    return formatearFecha(v);
  }
  if (campo === "valvula_cga") return `CGA ${v}`;
  return v;
}

/**
 * Qué cambió una edición, en el orden de la ficha: «Vence el: 08/11/2027 →
 * 08/11/2028». Vacío en los demás movimientos.
 */
export function cambiosDeEdicion(m: Pick<MovimientoCilindro, "cambios">) {
  if (!m.cambios) return [];
  return CAMPOS_EDITABLES_CILINDRO.flatMap((campo) => {
    const par = m.cambios?.[campo];
    if (!par) return [];
    return [
      {
        campo: ETIQUETA_CAMPO_CILINDRO[campo],
        antes: valorDeCampo(campo, par[0]),
        despues: valorDeCampo(campo, par[1]),
      },
    ];
  });
}

/** Lo que dice el efecto de anular cada movimiento, antes de confirmar. */
export const EFECTO_ANULAR_CILINDRO: Partial<
  Record<TipoEnLogCilindro, string>
> = {
  alta: "El cilindro deja de estar en el inventario; su historia lo sigue nombrando.",
  traslado:
    "El cilindro vuelve al sitio de donde salió (y, si lo desconectó, vuelve a quedar conectado).",
  conexion:
    "El cilindro queda desconectado y, si había desconectado a otro del mismo gas, ese vuelve a quedar conectado.",
  desconexion: "El cilindro vuelve a quedar conectado.",
  baja: "El cilindro vuelve al inventario, en el sitio donde estaba.",
};

// ---- Filtros ---------------------------------------------------------------------

/**
 * Los estados del filtro: si sigue en el inventario. Por defecto, los que
 * siguen. El uso y la vigencia tienen sus propios filtros (BAIRE-152, 153).
 */
export const ESTADOS_FILTRO = [
  { valor: "activos", texto: "En el inventario" },
  { valor: "de_baja", texto: "De baja" },
  { valor: "todos", texto: "Todos" },
] as const;
export type EstadoFiltro = (typeof ESTADOS_FILTRO)[number]["valor"];

export const USOS_FILTRO: { valor: UsoCilindro; texto: string }[] = [
  { valor: "conectado", texto: "Conectados" },
  { valor: "guardado", texto: "Guardados" },
];

export const VIGENCIAS_FILTRO: { valor: Vigencia; texto: string }[] = [
  { valor: "vigente", texto: "Vigentes" },
  { valor: "vence_pronto", texto: "Próximos a vencer" },
  { valor: "vencido", texto: "Vencidos" },
];

export type FiltroCilindros = {
  texto: string;
  /** Un sitio_code, o null para todos. */
  sitio: string | null;
  /** co, no, so2, o null. */
  gas: string | null;
  /** Conectados o guardados (`usoDelCilindro`), o null. */
  uso?: UsoCilindro | null;
  /** Por la fecha de vencimiento del certificado, o null. */
  vigencia?: Vigencia | null;
  estado: EstadoFiltro;
};

function cumpleEstado(c: Cilindro, estado: EstadoFiltro) {
  switch (estado) {
    case "activos":
      return !c.de_baja;
    case "de_baja":
      return c.de_baja;
    case "todos":
      return true;
  }
}

/**
 * Filtra en el navegador (son decenas de cilindros). El texto busca en el
 * número de cilindro, el certificado y el proveedor, sin mayúsculas ni tildes.
 */
export function filtrarCilindros<T extends Cilindro>(
  cilindros: T[],
  f: FiltroCilindros,
): T[] {
  const plano = (s: string) =>
    s
      .normalize("NFD")
      .replace(/\p{Diacritic}/gu, "")
      .toLowerCase();
  const texto = plano(f.texto.trim());
  return cilindros.filter(
    (c) =>
      cumpleEstado(c, f.estado) &&
      (!f.uso || usoDelCilindro(c) === f.uso) &&
      (!f.vigencia || vigencia(c) === f.vigencia) &&
      (f.sitio === null || c.sitio_code === f.sitio) &&
      (f.gas === null || c.parameter_code === f.gas) &&
      (texto === "" ||
        plano(
          `${c.numero_cilindro} ${c.certificado} ${c.proveedor ?? ""}`,
        ).includes(texto)),
  );
}
