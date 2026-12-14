import { z } from "zod";
import {
  type AccionRepuesto,
  CodigoSchema,
  descripcionMantenimiento,
  InstanteSchema,
  LineaRepuestoSchema,
  MotivoSchema,
  TIPOS_MANTENIMIENTO,
  type TipoMantenimiento,
  textoOpcional,
} from "@/lib/inventario/models";

// El mantenimiento de los equipos y de los sitios (schema `inventario` de
// airedb, data V34, BAIRE-116; ADR 0019 de infra). El portal LEE
// `inventario.v_mantenimientos` y ESCRIBE solo por las funciones
// (registrar_mantenimiento, cerrar_mantenimiento, repuestos_mantenimiento,
// reabrir_mantenimiento, anular_mantenimiento,
// adjuntar_documento_mantenimiento). Acá se valida la FORMA; las reglas (que la
// salida deje al equipo en mantenimiento, que no queden repuestos pendientes,
// el saldo del stock) las valida la base, y su mensaje es el que se muestra.

const Id = z.number().int().positive();
export const MantenimientoIdSchema = z.coerce.number().int().positive();

const lineas = (acciones: AccionRepuesto[], mensaje: string, minimo = 0) =>
  z
    .array(LineaRepuestoSchema)
    .min(minimo, "Falta algún repuesto")
    .max(50, "Demasiados repuestos")
    .refine((ls) => ls.every((l) => acciones.includes(l.accion)), mensaje);

const patrones = z.array(Id).max(20, "Demasiados patrones").default([]);

/**
 * Registrar un mantenimiento: de un equipo o de un sitio. Sin `fin` queda
 * abierto (la configuración no: es un instante). Con `movimiento_id` es el
 * que abre la salida de un equipo que ya está en el laboratorio o el service:
 * empieza con ella, y `inicio` no va.
 */
export const RegistrarSchema = z
  .object({
    tipo: z.enum(TIPOS_MANTENIMIENTO),
    instrument_id: Id.nullish(),
    sitio: CodigoSchema.nullish(),
    inicio: InstanteSchema.nullish(),
    fin: InstanteSchema.nullish(),
    descripcion: descripcionMantenimiento,
    realizado_por: textoOpcional(120, "Quién lo hizo"),
    proveedor_id: Id.nullish(),
    remito: textoOpcional(60, "El remito"),
    movimiento_id: Id.nullish(),
    equipos: patrones,
    cilindros: patrones,
    repuestos: lineas(
      ["consumo", "llevar"],
      "Al registrarlo, un repuesto se usa o se lleva",
    ).default([]),
  })
  .superRefine((p, ctx) => {
    const falta = (path: string, message: string) =>
      ctx.addIssue({ code: "custom", path: [path], message });
    if (Boolean(p.instrument_id) === Boolean(p.sitio)) {
      falta("instrument_id", "Un mantenimiento es de un equipo o de un sitio");
    }
    if (!p.inicio && !p.movimiento_id) {
      falta("inicio", "Falta cuándo empezó");
    }
    if (p.movimiento_id && !p.instrument_id) {
      falta("movimiento_id", "La salida al service es de un equipo");
    }
  });
export type RegistrarPedido = z.infer<typeof RegistrarSchema>;

/** Cerrar uno abierto: cuándo terminó, qué se hizo y qué pasó con los repuestos. */
export const CerrarSchema = z.object({
  fin: InstanteSchema,
  trabajo: textoOpcional(2000, "El trabajo"),
  realizado_por: textoOpcional(120, "Quién lo hizo"),
  equipos: patrones,
  cilindros: patrones,
  repuestos: lineas(
    ["consumo", "devolver"],
    "Al cerrar, un repuesto se usó o se devolvió",
  ).default([]),
});
export type CerrarPedido = z.infer<typeof CerrarSchema>;

/** Repuestos de uno abierto, después de registrarlo. */
export const RepuestosSchema = z.object({
  instante: InstanteSchema,
  repuestos: lineas(
    ["consumo", "llevar", "devolver"],
    "Un repuesto se usa, se lleva o se devuelve",
    1,
  ),
});
export type RepuestosPedido = z.infer<typeof RepuestosSchema>;

/** Reabrir o anular: siempre con motivo. */
export const ConMotivoSchema = z.object({ motivo: MotivoSchema });

export const ListarSchema = z.object({
  instrument_id: z.coerce.number().int().positive().optional(),
});

// ---- Respuestas --------------------------------------------------------------------

export type EstadoMantenimiento = "abierto" | "cerrado" | "anulado";

export type RepuestoDelMantenimiento = {
  repuesto_id: number;
  marca: string;
  numero_parte: string;
  descripcion: string;
  unidad: string;
  consumidos: number;
  llevados: number;
  devueltos: number;
  /** Llevados que todavía no se usaron ni se devolvieron. */
  pendientes: number;
};

export type DocumentoDelMantenimiento = {
  documento_id: number;
  nombre_archivo: string;
  tamano_bytes: number;
  subido_por: string;
  subido_en: string;
};

/** Un mantenimiento (inventario.v_mantenimientos). */
export type Mantenimiento = {
  mantenimiento_id: number;
  tipo: TipoMantenimiento;
  tipo_nombre: string;
  /** Null: es de un sitio (una estación, el laboratorio). */
  instrument_id: number | null;
  marca: string | null;
  modelo: string | null;
  serie: string | null;
  clase: string | null;
  /** Donde se hizo: el sitio, o donde estaba el equipo al empezar. */
  sitio_code: string;
  sitio_nombre: string;
  sitio_tipo: string;
  station_code: string | null;
  inicio: string;
  /** Null mientras está abierto. */
  fin: string | null;
  abierto: boolean;
  anulado: boolean;
  /** La falla o lo que se fue a hacer. */
  descripcion: string;
  /** Lo que se hizo, del cierre. */
  trabajo: string | null;
  realizado_por: string | null;
  proveedor_id: number | null;
  proveedor: string | null;
  remito: string | null;
  /** La salida al laboratorio o al service que lo abrió. */
  movimiento_salida_id: number | null;
  /** La vuelta que lo cerró. */
  movimiento_vuelta_id: number | null;
  /** Días que lleva (abierto) o que duró, en días de Buenos Aires. */
  dias: number;
  /** Los patrones: calibrador o generador de cero, y cilindros. */
  equipos: { instrument_id: number; nombre: string }[];
  cilindros: {
    cilindro_id: number;
    numero: string;
    gas: string;
    concentracion: number;
    unidad: string;
    vence_el: string;
  }[];
  repuestos: RepuestoDelMantenimiento[];
  repuestos_pendientes: number;
  documentos: DocumentoDelMantenimiento[];
  registrado_por: string;
  registrado_en: string;
  cerrado_por: string | null;
  cerrado_en: string | null;
  anulado_por: string | null;
  anulado_en: string | null;
  motivo_anulacion: string | null;
  reaperturas: number;
};

/** Lo que le pasó a un mantenimiento después de registrarlo. */
export type Asiento = {
  asiento_id: number;
  tipo: "cierre" | "reapertura" | "anulacion";
  /** El fin, en un cierre. */
  instante: string | null;
  trabajo: string | null;
  realizado_por: string | null;
  /** La vuelta del equipo que lo cerró. */
  movimiento_id: number | null;
  motivo: string | null;
  registrado_por: string;
  registrado_en: string;
};

export type MantenimientoConAsientos = Mantenimiento & { asientos: Asiento[] };
