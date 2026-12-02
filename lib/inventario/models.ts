import { z } from "zod";

// El inventario de instrumentos (schema `inventario` de airedb, V22 en
// ba-aire/data, ADR 0018 de infra). Qué aparato estuvo en qué cabina y desde
// cuándo: de eso sale a qué instrumento se atribuye cada minuto de silver.
//
// El portal LEE las vistas y ESCRIBE solo por las cinco funciones de V22
// (alta_instrumento, instalar, retirar, mudar, anular), que dejan cada cambio
// en el log append-only `inventario.movimiento`. Acá se valida la FORMA del
// pedido; la base vuelve a validar todo (orden de los movimientos, cabina
// libre, cadencia, nada futuro) y su mensaje es el que ve el usuario.

const codigo = z
  .string()
  .trim()
  .regex(/^[a-z0-9_]+$/, "Código inválido");

export const MOTIVO_MIN = 10;
export const MOTIVO_MAX = 1000;
const motivo = z
  .string()
  .trim()
  .min(MOTIVO_MIN, `El motivo necesita al menos ${MOTIVO_MIN} caracteres`)
  .max(MOTIVO_MAX, `El motivo no puede pasar de ${MOTIVO_MAX} caracteres`);

// Un instante con zona explícita (ISO), al minuto. La pantalla lo arma desde la
// hora de Buenos Aires (lib/inventario/presentacion.ts, buenosAiresAIso). Que
// no sea futuro lo verifica la base contra su reloj, no el del servidor.
const instante = z
  .string()
  .refine((s) => /(Z|[+-]\d{2}:\d{2})$/.test(s), "Falta la zona del instante")
  .refine((s) => !Number.isNaN(Date.parse(s)), "Instante inválido")
  .refine((s) => {
    const d = new Date(s);
    return d.getUTCSeconds() === 0 && d.getUTCMilliseconds() === 0;
  }, "El instante va en minutos enteros");

const InstrumentId = z.coerce.number().int().positive();
export const InstrumentIdSchema = InstrumentId;
export const MovimientoIdSchema = z.coerce.number().int().positive();

/** Una cabina y lo que mide ahí (la tabla de bronze: co, nox, pm10...). */
const Lugar = z.object({ station_code: codigo, measurement: codigo });

// ---- Alta ----------------------------------------------------------------------
// Un aparato nuevo: marca y modelo de dim.models, número de serie, y su
// configuración (cadencia, rango). Opcionalmente se instala en el mismo pedido
// y en el mismo instante, en la misma transacción: es el caso de siempre.

export const AltaSchema = z
  .object({
    marca: z.string().trim().min(1, "Falta la marca"),
    modelo: z.string().trim().min(1, "Falta el modelo"),
    serie: z
      .string()
      .trim()
      .min(1, "Falta el número de serie")
      .max(100, "El número de serie no puede pasar de 100 caracteres"),
    // Segundos entre lecturas. Sin cadencia el aparato se puede dar de alta,
    // pero no instalar: silver invalidaría todo lo que mida.
    cadencia_seg: z
      .number()
      .positive("La cadencia tiene que ser positiva")
      .nullish(),
    rango_operativo: z
      .number()
      .positive("El rango tiene que ser positivo")
      .nullish(),
    instante,
    motivo,
    instalar_en: Lugar.nullish(),
  })
  .refine((v) => !v.instalar_en || v.cadencia_seg != null, {
    message: "Para instalarlo hace falta la cadencia",
    path: ["cadencia_seg"],
  });
export type AltaPedido = z.infer<typeof AltaSchema>;

// ---- Movimiento de un aparato que ya existe -----------------------------------

export const TIPOS_MOVIMIENTO = ["instalacion", "mudanza", "retiro"] as const;
export type TipoMovimiento = (typeof TIPOS_MOVIMIENTO)[number];

export const MovimientoSchema = z.discriminatedUnion("tipo", [
  z.object({
    tipo: z.literal("instalacion"),
    instrument_id: InstrumentId,
    destino: Lugar,
    instante,
    motivo,
  }),
  z.object({
    tipo: z.literal("mudanza"),
    instrument_id: InstrumentId,
    destino: Lugar,
    instante,
    motivo,
  }),
  z.object({
    tipo: z.literal("retiro"),
    instrument_id: InstrumentId,
    instante,
    motivo,
  }),
]);
export type MovimientoPedido = z.infer<typeof MovimientoSchema>;

export const AnularSchema = z.object({ motivo });

// ---- Listado ---------------------------------------------------------------------

export const ListarMovimientosSchema = z.object({
  instrument_id: InstrumentId.optional(),
  station_code: codigo.optional(),
});
export type ListarMovimientosFiltros = z.infer<typeof ListarMovimientosSchema>;

export const LIMITE_LISTADO = 500;

// ---- Respuestas ------------------------------------------------------------------

/** Un aparato del inventario y dónde está HOY (null: dado de alta, sin instalar). */
export type Instrumento = {
  instrument_id: number;
  marca: string;
  modelo: string;
  serie: string;
  station_code: string | null;
  station_name: string | null;
  measurement: string | null;
  instalado_desde: string | null;
  cadencia_seg: number | null;
  rango_operativo: number | null;
  /** El último movimiento vigente: el único que se puede anular. */
  ultimo_movimiento_id: number | null;
};

export type TipoEnLog =
  | "alta"
  | "instalacion"
  | "retiro"
  | "mudanza"
  | "anulacion";

/** Una fila del log (inventario.v_movimiento). */
export type Movimiento = {
  movimiento_id: number;
  tipo: TipoEnLog;
  instrument_id: number;
  marca: string | null;
  modelo: string | null;
  serie: string | null;
  /** Cuándo pasó en la cabina. Null en una anulación: no pasó, se registró. */
  instante: string | null;
  origen: { station_code: string; measurement: string } | null;
  destino: { station_code: string; measurement: string } | null;
  cadencia_seg: number | null;
  rango_operativo: number | null;
  anula_a: number | null;
  motivo: string;
  registrado_por: string;
  registrado_en: string;
  procedencia: "portal" | "migracion" | "importacion";
  anulado: boolean;
  anulable: boolean;
};

export type CatalogoInventario = {
  estaciones: { station_code: string; station_name: string }[];
  /** Las tablas de bronze: un equipo por measurement (co, nox, meteo...). */
  measurements: string[];
  modelos: { marca: string; modelo: string }[];
};
