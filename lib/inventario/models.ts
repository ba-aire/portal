import { z } from "zod";

// El inventario de equipos (schema `inventario` de airedb, V22 y V23 en
// ba-aire/data, ADR 0018 y 0019 de infra). Qué equipo estuvo en qué cabina
// midiendo qué, y desde cuándo: de eso sale a qué instrumento se atribuye cada
// minuto de silver. Desde V23, además, en qué sitio está (una cabina, el
// depósito, el laboratorio, el service externo) y en qué estado.
//
// El portal LEE las vistas y ESCRIBE solo por las funciones de `inventario`
// (alta_instrumento, instalar, mudar, retirar, ubicar, cambiar_estado, baja,
// anular), que dejan cada cambio en el log append-only `inventario.movimiento`. Acá se valida la FORMA del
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
// configuración (cadencia, rango). Solo eso: instalarlo es un movimiento aparte.
// Un equipo nuevo entra a la red una vez por año, y entre que llega y que se
// instala suele pasar por el depósito o el laboratorio.

export const AltaSchema = z.object({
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
});
export type AltaPedido = z.infer<typeof AltaSchema>;

// ---- Movimiento de un aparato que ya existe -----------------------------------
//   instalacion    empieza a medir en una cabina (y queda ubicado ahí)
//   mudanza        pasa a medir en otra cabina o measurement, en el mismo instante
//   retiro         deja de medir y va a un sitio (depósito, laboratorio, service,
//                  o la misma cabina, sin medir)
//   ubicacion      pasa de un sitio a otro sin medir (un traslado)
//   cambio_estado  el estado que declara quien registra
//   baja           sale del inventario para siempre; tiene que estar retirado

export const TIPOS_MOVIMIENTO = [
  "instalacion",
  "mudanza",
  "retiro",
  "ubicacion",
  "cambio_estado",
  "baja",
] as const;
export type TipoMovimiento = (typeof TIPOS_MOVIMIENTO)[number];

const base = { instrument_id: InstrumentId, instante, motivo };

/** El estado final: lo deja `baja` y no admite otro movimiento. */
export const ESTADO_BAJA = "de_baja";

export const MovimientoSchema = z.discriminatedUnion("tipo", [
  z.object({ tipo: z.literal("instalacion"), destino: Lugar, ...base }),
  z.object({ tipo: z.literal("mudanza"), destino: Lugar, ...base }),
  // Un retiro sin destino ya no existe desde el portal (ADR 0019).
  z.object({ tipo: z.literal("retiro"), sitio: codigo, ...base }),
  z.object({ tipo: z.literal("ubicacion"), sitio: codigo, ...base }),
  // de_baja no es un estado que se elige: es el movimiento `baja`. La base
  // también lo rechaza.
  z.object({
    tipo: z.literal("cambio_estado"),
    estado: codigo.refine(
      (e) => e !== ESTADO_BAJA,
      "Para dar de baja un equipo, usar «Dar de baja»",
    ),
    ...base,
  }),
  z.object({ tipo: z.literal("baja"), ...base }),
]);
export type MovimientoPedido = z.infer<typeof MovimientoSchema>;

export const AnularSchema = z.object({ motivo });

// ---- Listado ---------------------------------------------------------------------

// Siempre de un equipo: el log completo del inventario no se lista en el
// portal (se sacó la vista Movimientos). Cada ficha muestra el suyo.
export const ListarMovimientosSchema = z.object({
  instrument_id: InstrumentId,
});
export type ListarMovimientosFiltros = z.infer<typeof ListarMovimientosSchema>;

export const LIMITE_LISTADO = 500;

// ---- Respuestas ------------------------------------------------------------------

/**
 * Un equipo del inventario, como está HOY. Puesto (station_code, measurement),
 * sitio y estado son independientes: null es "no mide", "sin ubicar" o "sin
 * estado", que son casos reales (lo retirado antes de V23 no tiene lugar
 * conocido).
 */
export type Instrumento = {
  instrument_id: number;
  marca: string;
  modelo: string;
  serie: string;
  /** dim.clases_equipo: analizador, meteorologia, calibrador, generador_cero. */
  clase: string;
  /** Si su clase tiene puesto de medición: solo esas se instalan. */
  mide: boolean;
  station_code: string | null;
  station_name: string | null;
  measurement: string | null;
  instalado_desde: string | null;
  sitio_code: string | null;
  sitio_nombre: string | null;
  sitio_tipo: string | null;
  ubicado_desde: string | null;
  estado: string | null;
  estado_desde: string | null;
  cadencia_seg: number | null;
  rango_operativo: number | null;
  /**
   * La unidad del rango: la del parámetro que mide en su puesto o, sin
   * puesto, la de su límite de detección. Null si no se sabe (meteo, o un
   * modelo sin límite relevado que no está midiendo).
   */
  rango_unidad: string | null;
  /**
   * El límite inferior de detección del modelo para el promedio de 1 hora, del
   * manual (dim.models, data V20), en la unidad del parámetro que mide, con la
   * cita del manual. Null en los modelos que nadie relevó todavía.
   */
  limite_deteccion: number | null;
  limite_deteccion_unidad: string | null;
  limite_deteccion_fuente: string | null;
  /** El último movimiento vigente: el único que se puede anular. */
  ultimo_movimiento_id: number | null;
};

export type TipoEnLog = TipoMovimiento | "alta" | "anulacion";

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
  /** El puesto de medición de donde sale y al que va. */
  origen: { station_code: string; measurement: string } | null;
  destino: { station_code: string; measurement: string } | null;
  /** Los sitios (V23). En los movimientos de V22, el de la cabina. */
  origen_sitio: string | null;
  destino_sitio: string | null;
  /** El estado en que queda: en un cambio de estado y en una baja. */
  estado: string | null;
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

/**
 * Un sitio de dim.sites (data V27). `activo` false: ya no se usa como destino
 * (el depósito y el laboratorio, que están en el predio de CIFA), pero la
 * historia lo sigue nombrando.
 */
export type Sitio = {
  sitio_code: string;
  nombre: string;
  tipo: string;
  activo: boolean;
};
export type Estado = {
  estado: string;
  nombre: string;
  descripcion: string;
  final: boolean;
};
export type Clase = { clase: string; nombre: string; mide: boolean };

export type CatalogoInventario = {
  estaciones: { station_code: string; station_name: string }[];
  /** Las tablas de bronze: un equipo por measurement (co, nox, meteo...). */
  measurements: string[];
  /** dim.models; el id lo usan los modelos compatibles de un repuesto (V31). */
  modelos: { model_id: number; marca: string; modelo: string; clase: string }[];
  /** Los vocabularios de V23, en su orden (cabinas primero). */
  sitios: Sitio[];
  estados: Estado[];
  clases: Clase[];
};

// Los validadores de base, para los cilindros y los repuestos (V30, V31), que
// tienen sus propios modelos en lib/inventario/cilindros y repuestos.
export {
  codigo as CodigoSchema,
  instante as InstanteSchema,
  motivo as MotivoSchema,
};
