import { z } from "zod";
import { CodigoSchema, InstanteSchema, MotivoSchema } from "../models";

// Los cilindros de gas patrón (data V30, BAIRE-108). NO son equipos (ADR 0019
// de infra): tienen su tabla, su log (`inventario.cilindro_movimiento`) y sus
// funciones. Un cilindro está en un sitio (una cabina, CIFA, el service) y, en
// una cabina, puede estar conectado. Hay uno conectado por gas y cabina:
// conectar otro del mismo gas desconecta el anterior en el mismo instante.
// Puede haber varios del mismo gas en la cabina (de repuesto, vencidos).
//
// El portal LEE las vistas `v_cilindros` y `v_cilindro_movimiento` y ESCRIBE
// solo por las funciones (alta_cilindro, trasladar_cilindro, conectar_cilindro,
// desconectar_cilindro, baja_cilindro, anular_cilindro y
// adjuntar_certificado_cilindro). Acá se valida la forma del pedido; la base
// valida todo lo demás y su mensaje es el que ve el usuario.

/** Los gases que se calibran con cilindro: el O3 se genera, el NO2 sale del NO. */
export const GASES_CILINDRO = ["co", "no", "so2"] as const;
export type GasCilindro = (typeof GASES_CILINDRO)[number];
export const UNIDADES_CILINDRO = ["ppm", "ppb"] as const;

/**
 * Se marca como «próximo a vencer» desde este número de días antes: un año
 * (BAIRE-152, 2026-12-13; antes eran 90 días).
 */
export const VENCE_PRONTO_DIAS = 365;

/** El PDF del certificado: el mismo límite que la base (data V30). */
export const MAX_PDF_BYTES = 10 * 1024 * 1024;
/** «%PDF-»: lo primero de todo PDF. La base lo vuelve a mirar. */
const FIRMA_PDF = [0x25, 0x50, 0x44, 0x46, 0x2d];

export const CilindroIdSchema = z.coerce.number().int().positive();
export const MovimientoCilindroIdSchema = z.coerce.number().int().positive();

const fecha = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Fecha inválida")
  .refine((s) => !Number.isNaN(Date.parse(`${s}T00:00:00Z`)), "Fecha inválida");

export function esPdf(contenido: Uint8Array) {
  return FIRMA_PDF.every((b, i) => contenido[i] === b);
}

/** Un PDF subido: nombre del archivo y contenido. */
export const ArchivoPdfSchema = z.object({
  nombre: z
    .string()
    .trim()
    .min(1, "Falta el nombre del archivo")
    .max(255, "El nombre del archivo no puede pasar de 255 caracteres"),
  // Un Uint8Array (o un Buffer) de cualquier realm: `instanceof` falla con
  // los que crea otro contexto (jsdom en los tests).
  contenido: z
    .custom<Uint8Array>(
      (v) =>
        ArrayBuffer.isView(v) &&
        Object.prototype.toString.call(v) === "[object Uint8Array]",
      "Falta el archivo",
    )
    .refine((c) => c.length <= MAX_PDF_BYTES, "El PDF pesa más de 10 MB")
    .refine((c) => c.length >= FIRMA_PDF.length && esPdf(c), {
      message: "El archivo no es un PDF",
    }),
});
export type ArchivoPdf = z.infer<typeof ArchivoPdfSchema>;

// ---- Alta ----------------------------------------------------------------------
// Un cilindro que llega: su número, el gas y la concentración del certificado
// con su incertidumbre, el certificado con sus fechas, el proveedor (opcional),
// los datos del cilindro (válvula CGA, presiones, volumen, número de parte; data
// V33, BAIRE-157) y en qué sitio queda. Conectarlo es otro movimiento. El PDF
// del certificado, si viene, se adjunta en la misma transacción.

/** Una incertidumbre del certificado, en %: mayor que 0 y menor que 100. */
const porcentaje = (falta: string) =>
  z
    .number({ message: falta })
    .positive("La incertidumbre tiene que ser mayor que cero")
    .lt(100, "La incertidumbre tiene que ser menor que 100 %");
const positivo = (que: string) =>
  z.number().positive(`${que} tiene que ser mayor que cero`).nullish();

/**
 * Los datos de un cilindro que se cargan en el alta y se corrigen después
 * (data V33): todo salvo el gas, el sitio y el instante.
 */
const datosCilindro = {
  numero_cilindro: z
    .string()
    .trim()
    .min(1, "Falta el número de cilindro")
    .max(100, "El número de cilindro no puede pasar de 100 caracteres"),
  concentracion: z
    .number({ message: "Falta la concentración" })
    .positive("La concentración tiene que ser positiva"),
  unidad: z.enum(UNIDADES_CILINDRO, { message: "Unidad no admitida" }),
  /** La incertidumbre de la concentración, en % (el «± 1 %» del certificado). */
  incertidumbre: porcentaje("Falta la incertidumbre de la concentración"),
  /** Solo en un cilindro de NO: el NOx total, en la misma unidad. */
  nox_concentracion: positivo("La concentración de NOx"),
  /** Si el certificado lo da con incertidumbre; sin ella, es de referencia. */
  nox_incertidumbre: porcentaje("Falta la incertidumbre del NOx").nullish(),
  certificado: z
    .string()
    .trim()
    .min(1, "Falta el número de certificado")
    .max(100, "El número de certificado no puede pasar de 100 caracteres"),
  certificado_el: fecha,
  vence_el: fecha,
  proveedor_id: z.number().int().positive().nullish(),
  /** Quien prepara y certifica la mezcla (Airgas, Praxair): texto libre. */
  fabricante: z
    .string()
    .trim()
    .max(100, "El fabricante no puede pasar de 100 caracteres")
    .nullish(),
  /** La conexión de la válvula: el número CGA de tres cifras (350, 660). */
  valvula_cga: z
    .string()
    .trim()
    .regex(/^\d{3}$/, "La válvula es un número CGA de tres cifras"),
  presion_llenado_psig: positivo("La presión de llenado"),
  presion_minima_psig: positivo("La presión mínima de uso"),
  volumen_ft3: positivo("El volumen"),
  /** El número de parte del proveedor (como el de un repuesto). */
  numero_parte: z
    .string()
    .trim()
    .max(100, "El número de parte no puede pasar de 100 caracteres")
    .nullish(),
  motivo: MotivoSchema,
};

type DatosParaReglas = {
  certificado_el: string;
  vence_el: string;
  nox_concentracion?: number | null;
  nox_incertidumbre?: number | null;
  presion_llenado_psig?: number | null;
  presion_minima_psig?: number | null;
};

/** Las reglas entre campos, las mismas en el alta y en la edición. */
function conReglas<T extends z.ZodType<DatosParaReglas>>(esquema: T) {
  return esquema
    .refine((a) => a.vence_el > a.certificado_el, {
      message: "El vencimiento tiene que ser posterior a la certificación",
      path: ["vence_el"],
    })
    .refine((a) => a.nox_incertidumbre == null || a.nox_concentracion != null, {
      message: "La incertidumbre del NOx va con su concentración",
      path: ["nox_incertidumbre"],
    })
    .refine(
      (a) =>
        a.presion_minima_psig == null ||
        a.presion_llenado_psig == null ||
        a.presion_minima_psig < a.presion_llenado_psig,
      {
        message:
          "La presión mínima de uso tiene que ser menor que la de llenado",
        path: ["presion_minima_psig"],
      },
    );
}

export const AltaCilindroSchema = conReglas(
  z.object({
    ...datosCilindro,
    gas: z.enum(GASES_CILINDRO, { message: "Gas no admitido" }),
    sitio: CodigoSchema,
    instante: InstanteSchema,
    /** El PDF del certificado, si se tiene a mano. */
    pdf: ArchivoPdfSchema.nullish(),
  }),
).refine((a) => a.gas === "no" || a.nox_concentracion == null, {
  message: "El NOx solo va en un cilindro de NO",
  path: ["nox_concentracion"],
});
export type AltaCilindroPedido = z.infer<typeof AltaCilindroSchema>;

// ---- Edición -----------------------------------------------------------------------
// Corrige los datos de un cilindro ya dado de alta: todos como quedan, salvo el
// gas (data V33, editar_cilindro). La incertidumbre y la válvula pueden venir
// vacías solo si el cilindro no las tenía (uno de antes de V33): eso, y que el
// NOx vaya solo en uno de NO, lo decide la base, que conoce el cilindro.
export const EdicionCilindroSchema = conReglas(
  z.object({
    ...datosCilindro,
    incertidumbre: datosCilindro.incertidumbre.nullable(),
    valvula_cga: datosCilindro.valvula_cga.nullable(),
  }),
);
export type EdicionCilindroPedido = z.infer<typeof EdicionCilindroSchema>;

// ---- Movimientos de un cilindro que ya existe --------------------------------------
//   traslado     a otro sitio (si estaba conectado, se desconecta)
//   conexion     en la cabina donde está; desconecta al del mismo gas
//   desconexion  sigue en la cabina, sin conectar
//   baja         sale del inventario (vacío, devuelto); si estaba conectado, se desconecta

export const TIPOS_MOVIMIENTO_CILINDRO = [
  "traslado",
  "conexion",
  "desconexion",
  "baja",
] as const;
export type TipoMovimientoCilindro = (typeof TIPOS_MOVIMIENTO_CILINDRO)[number];

const base = {
  cilindro_id: CilindroIdSchema,
  instante: InstanteSchema,
  motivo: MotivoSchema,
};

export const MovimientoCilindroSchema = z.discriminatedUnion("tipo", [
  z.object({ tipo: z.literal("traslado"), sitio: CodigoSchema, ...base }),
  z.object({ tipo: z.literal("conexion"), ...base }),
  z.object({ tipo: z.literal("desconexion"), ...base }),
  z.object({ tipo: z.literal("baja"), ...base }),
]);
export type MovimientoCilindroPedido = z.infer<typeof MovimientoCilindroSchema>;

export const AnularCilindroSchema = z.object({ motivo: MotivoSchema });

export const ListarMovimientosCilindroSchema = z.object({
  cilindro_id: CilindroIdSchema,
});

/** Un PDF nuevo para el certificado de un cilindro: reemplaza al anterior. */
export const CertificadoSchema = z.object({
  pdf: ArchivoPdfSchema,
  motivo: MotivoSchema,
});
export type CertificadoPedido = z.infer<typeof CertificadoSchema>;

// ---- Respuestas ------------------------------------------------------------------

/** Un cilindro como está hoy (inventario.v_cilindros). */
export type Cilindro = {
  cilindro_id: number;
  numero_cilindro: string;
  /** co, no o so2; `gas` es su nombre para mostrar (dim.parameters). */
  parameter_code: GasCilindro;
  gas: string;
  concentracion: number;
  unidad: string;
  /**
   * La incertidumbre de la concentración, en %, y los demás datos del
   * certificado y del cilindro (data V33). Null en los cilindros dados de alta
   * antes de V33, y en los opcionales que el alta no trajo.
   */
  incertidumbre: number | null;
  /** Solo en un cilindro de NO: el NOx total, en `unidad`. */
  nox_concentracion: number | null;
  /** Null con NOx: es de referencia, el certificado no lo garantiza. */
  nox_incertidumbre: number | null;
  /** El número CGA de la válvula: "350", "660". */
  valvula_cga: string | null;
  presion_llenado_psig: number | null;
  presion_minima_psig: number | null;
  volumen_ft3: number | null;
  numero_parte: string | null;
  /** Quien prepara y certifica la mezcla (Airgas, Praxair). */
  fabricante: string | null;
  /** El número del certificado. */
  certificado: string;
  /** Fechas (AAAA-MM-DD), sin hora: las del certificado. */
  certificado_el: string;
  vence_el: string;
  proveedor_id: number | null;
  proveedor: string | null;
  /** Contados en días de Buenos Aires. Negativo: vencido hace tantos días. */
  dias_para_vencer: number;
  vencido: boolean;
  /** Null: dado de baja (la baja cierra su ubicación). */
  sitio_code: string | null;
  sitio_nombre: string | null;
  sitio_tipo: string | null;
  ubicado_desde: string | null;
  en_uso: boolean;
  en_uso_desde: string | null;
  de_baja: boolean;
  de_baja_desde: string | null;
  alta_el: string | null;
  /** El PDF del certificado, si se adjuntó: se baja por su id. */
  certificado_documento_id: number | null;
  certificado_archivo: string | null;
};

export type TipoEnLogCilindro =
  | "alta"
  | TipoMovimientoCilindro
  | "anulacion"
  | "edicion";

/** Los datos que una edición puede cambiar, como los nombra `cambios`. */
export const CAMPOS_EDITABLES_CILINDRO = [
  "numero_cilindro",
  "concentracion",
  "unidad",
  "incertidumbre",
  "nox_concentracion",
  "nox_incertidumbre",
  "certificado",
  "certificado_el",
  "vence_el",
  "proveedor",
  "fabricante",
  "valvula_cga",
  "presion_llenado_psig",
  "presion_minima_psig",
  "volumen_ft3",
  "numero_parte",
] as const;
export type CampoEditableCilindro = (typeof CAMPOS_EDITABLES_CILINDRO)[number];
type ValorDato = string | number | null;

/** Una fila del log de un cilindro (inventario.v_cilindro_movimiento). */
export type MovimientoCilindro = {
  movimiento_id: number;
  tipo: TipoEnLogCilindro;
  cilindro_id: number;
  numero_cilindro: string | null;
  /** Null en una anulación: no pasó en la cabina, se registró. */
  instante: string | null;
  origen_sitio_code: string | null;
  origen_sitio_nombre: string | null;
  destino_sitio_code: string | null;
  destino_sitio_nombre: string | null;
  /** Un traslado o una baja que además lo desconectó. */
  desconecta: boolean;
  /**
   * Una desconexión que provocó la conexión de otro cilindro del mismo gas: el
   * número de ese cilindro. Se anula junto con aquella conexión, no sola.
   */
  reemplazado_por: string | null;
  /** En una conexión: el número del cilindro del mismo gas que desconectó. */
  reemplaza_a: string | null;
  anula_a: number | null;
  motivo: string;
  registrado_por: string;
  registrado_en: string;
  procedencia: "portal" | "migracion" | "importacion";
  anulado: boolean;
  anulable: boolean;
  /**
   * En una edición: qué cambió, [antes, después], con el proveedor por su
   * nombre y las fechas como AAAA-MM-DD. Null en los demás movimientos.
   */
  cambios: Partial<
    Record<CampoEditableCilindro, [ValorDato, ValorDato]>
  > | null;
};
