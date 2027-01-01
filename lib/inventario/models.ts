import { z } from "zod";

// El inventario de equipos (schema `inventario` de airedb, V22, V23 y V32 en
// ba-aire/data, ADR 0018 y 0019 de infra). Qué equipo estuvo en qué cabina
// midiendo qué, y desde cuándo: de eso sale a qué instrumento se atribuye cada
// minuto de silver. Desde V23, además, en qué sitio está (una cabina, el
// laboratorio, el service externo). Desde V32 el puesto tiene un rol (publica,
// a prueba, en uso) y el estado no se declara: se deduce del sitio y del
// puesto (BAIRE-154).
//
// El portal LEE las vistas y ESCRIBE solo por las funciones de `inventario`
// (alta_instrumento, cambiar_estado, baja, anular), que dejan cada cambio en el
// log append-only `inventario.movimiento`. Acá se valida la FORMA del pedido;
// la base vuelve a validar todo (orden de los movimientos, puesto libre,
// cadencia, clase, nada futuro) y su mensaje es el que ve el usuario.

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
const Cantidad = z
  .number()
  .positive("La cantidad tiene que ser positiva")
  .max(100000, "Cantidad demasiado grande");
export const InstrumentIdSchema = InstrumentId;
export const MovimientoIdSchema = z.coerce.number().int().positive();

// ---- Alta ----------------------------------------------------------------------
// Un aparato nuevo: marca y modelo de dim.models, número de serie, y su rango.
// Solo eso: instalarlo es un movimiento aparte. La cadencia no se pide: la base
// toma la del modelo (data V35, BAIRE-160), que es la del driver de colector.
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
  rango_operativo: z
    .number()
    .positive("El rango tiene que ser positivo")
    .nullish(),
  instante,
  motivo,
});
export type AltaPedido = z.infer<typeof AltaSchema>;

// ---- Estados (data V32, BAIRE-154) ----------------------------------------------
// El estado de un equipo se deduce de dónde está y de qué puesto ocupa:
//   midiendo           ocupa el puesto que publica en una cabina (uno por
//                      cabina y contaminante)
//   en_prueba          ocupa un puesto a prueba: mide, pero silver no lo lee
//   en_uso             un calibrador o un generador de aire cero en una cabina
//   fuera_de_servicio  en una cabina sin puesto (por falla, o porque no se usa)
//   en_mantenimiento   en el laboratorio o en el service externo, con el
//                      proveedor que lo atiende (obligatorio en el service)
//   de_baja            salió del inventario (la acción «Dar de baja»)
// `operativo` solo aparece en los cambios de estado registrados antes de V32.

/** El estado final: lo deja `baja` y no admite otro movimiento. */
export const ESTADO_BAJA = "de_baja";

/**
 * El nombre de la única acción que registra algo de un equipo (BAIRE-190): un
 * mantenimiento, un cambio de ubicación o de estado, o los dos juntos. Está en
 * un solo lugar: lo usan el botón, los avisos y los mensajes de la base.
 */
export const ACCION_EQUIPO = "Registrar mantenimiento";

/** A los que pasa un equipo con `ACCION_EQUIPO`. De baja va aparte. */
export const ESTADOS_ELEGIBLES = [
  "midiendo",
  "en_prueba",
  "en_uso",
  "fuera_de_servicio",
  "en_mantenimiento",
] as const;
export type EstadoElegible = (typeof ESTADOS_ELEGIBLES)[number];

/** A los que pasa el que medía cuando entra otro a su puesto (recambio). */
export const ESTADOS_SALIENTE = [
  "en_prueba",
  "fuera_de_servicio",
  "en_mantenimiento",
] as const;
export type EstadoSaliente = (typeof ESTADOS_SALIENTE)[number];

/** Los estados que ocupan un puesto con contaminante. */
export const ESTADOS_CON_CONTAMINANTE: readonly string[] = [
  "midiendo",
  "en_prueba",
];

/** El rol del puesto (data V32): publica, a prueba, o en uso (sin contaminante). */
export type Rol = "publica" | "prueba" | "uso";

// ---- Mantenimiento (data V34, BAIRE-116) ------------------------------------------
// Los tipos (dim.tipos_mantenimiento). La configuración es un instante: no abre
// una salida.
export const TIPOS_MANTENIMIENTO = [
  "preventivo",
  "correctivo",
  "calibracion",
  "verificacion",
  "configuracion",
] as const;
export type TipoMantenimiento = (typeof TIPOS_MANTENIMIENTO)[number];

/**
 * Qué pasó con un repuesto en un mantenimiento: se usó (`consumo`, sale del
 * sitio indicado), se lo llevó el service o el laboratorio (`llevar`, va del
 * sitio indicado al del mantenimiento) o volvió sin usar (`devolver`, del
 * sitio del mantenimiento al indicado).
 */
export const ACCIONES_REPUESTO = ["consumo", "llevar", "devolver"] as const;
export type AccionRepuesto = (typeof ACCIONES_REPUESTO)[number];

export const LineaRepuestoSchema = z.object({
  repuesto_id: z.number().int().positive(),
  cantidad: Cantidad,
  accion: z.enum(ACCIONES_REPUESTO),
  sitio: codigo,
});
export type LineaRepuesto = z.infer<typeof LineaRepuestoSchema>;

export const DESCRIPCION_MIN = 10;
export const descripcionMantenimiento = z
  .string()
  .trim()
  .min(
    DESCRIPCION_MIN,
    `La descripción necesita al menos ${DESCRIPCION_MIN} caracteres`,
  )
  .max(2000, "La descripción no puede pasar de 2000 caracteres");
export const textoOpcional = (max: number, que: string) =>
  z
    .string()
    .trim()
    .max(max, `${que} no puede pasar de ${max} caracteres`)
    .nullish()
    .transform((v) => (v ? v : null));

const lineasCon = (acciones: AccionRepuesto[], mensaje: string) =>
  z
    .array(LineaRepuestoSchema)
    .max(50, "Demasiados repuestos")
    .refine((ls) => ls.every((l) => acciones.includes(l.accion)), mensaje)
    .default([]);

/**
 * La salida al laboratorio o al service abre un mantenimiento, en la misma
 * transacción: de qué tipo, la falla o lo que se va a hacer, el remito, y los
 * repuestos que se lleva (o que se usaron al sacarlo).
 */
export const SalidaSchema = z.object({
  tipo: z.enum(["preventivo", "correctivo", "calibracion", "verificacion"]),
  descripcion: descripcionMantenimiento,
  remito: textoOpcional(60, "El remito"),
  repuestos: lineasCon(
    ["llevar", "consumo"],
    "Al salir, un repuesto se lleva o se usa",
  ),
});
export type SalidaPedido = z.infer<typeof SalidaSchema>;

/**
 * La vuelta cierra el mantenimiento abierto: qué se hizo, quién, y qué pasó
 * con los repuestos llevados (se usaron o se devolvieron).
 */
export const CierreSchema = z.object({
  mantenimiento_id: z.number().int().positive(),
  trabajo: textoOpcional(2000, "El trabajo"),
  realizado_por: textoOpcional(120, "Quién lo hizo"),
  repuestos: lineasCon(
    ["consumo", "devolver"],
    "Al cerrar, un repuesto se usó o se devolvió",
  ),
});
export type CierrePedido = z.infer<typeof CierreSchema>;

/**
 * Un mantenimiento hecho donde está el equipo que además le cambia el estado
 * (BAIRE-190): una reparación en la estación que lo vuelve a poner a medir, o
 * una falla que lo deja fuera de servicio. Terminado, su fin es el instante del
 * movimiento, que lo cierra; si no terminó, queda abierto y el equipo cambia
 * cuando empieza.
 */
export const HechoSchema = z.object({
  tipo: z.enum(TIPOS_MANTENIMIENTO),
  inicio: instante,
  terminado: z.boolean(),
  descripcion: descripcionMantenimiento,
  realizado_por: textoOpcional(120, "Quién lo hizo"),
  proveedor_id: z.number().int().positive().nullish(),
  remito: textoOpcional(60, "El remito"),
  equipos: z.array(z.number().int().positive()).max(20).default([]),
  cilindros: z.array(z.number().int().positive()).max(20).default([]),
  repuestos: lineasCon(
    ["consumo"],
    "En un mantenimiento hecho en el lugar, un repuesto se usa",
  ),
});
export type HechoPedido = z.infer<typeof HechoSchema>;

// ---- Movimiento de un aparato que ya existe -----------------------------------
//   cambio_estado  pasa a un estado, en un sitio (y con un contaminante, si
//                  mide o está a prueba). La base lo escribe como instalación,
//                  mudanza, retiro o traslado, según de dónde venga.
//   baja           sale del inventario para siempre; no tiene que tener puesto
//   montar_bomba   una bomba de vacío pasa a estar en uso, montada en un
//                  equipo que mide, en su estación (data V34)

export const TIPOS_MOVIMIENTO = [
  "cambio_estado",
  "baja",
  "montar_bomba",
] as const;
export type TipoMovimiento = (typeof TIPOS_MOVIMIENTO)[number];

const base = { instrument_id: InstrumentId, instante, motivo };
const ProveedorId = z.number().int().positive();
const SOLO_MANTENIMIENTO =
  "Un proveedor de mantenimiento va solo con un equipo que pasa a mantenimiento";

/** Un movimiento abre, cierra o acompaña UN mantenimiento. */
function unoSolo(
  p: {
    mantenimiento?: unknown;
    cierre?: unknown;
    hecho?: z.infer<typeof HechoSchema> | null;
    instante: string;
  },
  falta: (path: (string | number)[], message: string) => void,
) {
  if ([p.mantenimiento, p.cierre, p.hecho].filter(Boolean).length > 1) {
    falta(["hecho"], "Un movimiento va con un solo mantenimiento");
  }
  if (p.hecho && Date.parse(p.hecho.inicio) > Date.parse(p.instante)) {
    falta(["hecho", "inicio"], "El fin no puede ser anterior al inicio");
  }
}

const CambioEstado = z
  .object({
    tipo: z.literal("cambio_estado"),
    // de_baja no es un estado que se elige: es el movimiento `baja`. La base
    // también lo rechaza.
    estado: z.enum(ESTADOS_ELEGIBLES, {
      error: (i) =>
        i.input === ESTADO_BAJA
          ? "Para dar de baja un equipo, usar «Dar de baja»"
          : "Estado inválido",
    }),
    sitio: codigo,
    measurement: codigo.nullish(),
    // El proveedor de mantenimiento que lo atiende (data V32): obligatorio en
    // el service externo, optativo en el laboratorio. Que sea de
    // mantenimiento y que el sitio lo pida lo verifica la base.
    proveedor_id: ProveedorId.nullish(),
    // Si en el puesto que publica ya mide otro: a qué estado pasa ese (y, si
    // va a mantenimiento, a qué sitio y con qué proveedor). Se registra todo
    // junto.
    saliente: z
      .object({
        estado: z.enum(ESTADOS_SALIENTE),
        sitio: codigo.nullish(),
        proveedor_id: ProveedorId.nullish(),
      })
      .nullish(),
    // data V34: el mantenimiento que abre una salida al laboratorio o al
    // service, o el que cierra la vuelta.
    mantenimiento: SalidaSchema.nullish(),
    cierre: CierreSchema.nullish(),
    hecho: HechoSchema.nullish(),
    ...base,
  })
  .superRefine((p, ctx) => {
    const falta = (path: (string | number)[], message: string) =>
      ctx.addIssue({ code: "custom", path, message });
    const conContaminante = ESTADOS_CON_CONTAMINANTE.includes(p.estado);
    if (conContaminante && !p.measurement) {
      falta(["measurement"], "Falta el contaminante");
    }
    if (!conContaminante && p.measurement) {
      falta(["measurement"], "Ese estado no lleva contaminante");
    }
    if (p.saliente && p.estado !== "midiendo") {
      falta(["saliente"], "Solo un equipo que pasa a medir saca al que estaba");
    }
    if (p.proveedor_id && p.estado !== "en_mantenimiento") {
      falta(["proveedor_id"], SOLO_MANTENIMIENTO);
    }
    const aMantenimiento = p.saliente?.estado === "en_mantenimiento";
    if (p.saliente && aMantenimiento !== Boolean(p.saliente.sitio)) {
      falta(
        ["saliente", "sitio"],
        aMantenimiento
          ? "Falta a dónde va el que sale"
          : "El que sale queda en la misma estación",
      );
    }
    if (p.saliente?.proveedor_id && !aMantenimiento) {
      falta(["saliente", "proveedor_id"], SOLO_MANTENIMIENTO);
    }
    if (p.mantenimiento && p.estado !== "en_mantenimiento") {
      falta(
        ["mantenimiento"],
        "Un mantenimiento se abre con la salida al laboratorio o al service",
      );
    }
    if (p.cierre && p.estado === "en_mantenimiento") {
      falta(["cierre"], "El mantenimiento se cierra con la vuelta del equipo");
    }
    if (p.hecho && p.estado === "en_mantenimiento") {
      falta(
        ["hecho"],
        "La salida a mantenimiento abre su propio mantenimiento",
      );
    }
    unoSolo(p, falta);
  });

export const MovimientoSchema = z.discriminatedUnion("tipo", [
  CambioEstado,
  z.object({ tipo: z.literal("baja"), ...base }),
  z
    .object({
      tipo: z.literal("montar_bomba"),
      // El equipo que mide donde se monta la bomba (`instrument_id`).
      equipo_id: InstrumentId,
      // Como en un cambio de estado: cierra el suyo, o lleva uno hecho ahí.
      cierre: CierreSchema.nullish(),
      hecho: HechoSchema.nullish(),
      ...base,
    })
    .superRefine((p, ctx) =>
      unoSolo(p, (path, message) =>
        ctx.addIssue({ code: "custom", path, message }),
      ),
    ),
]);
export type MovimientoPedido = z.infer<typeof MovimientoSchema>;
export type CambioEstadoPedido = Extract<
  MovimientoPedido,
  { tipo: "cambio_estado" }
>;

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
 * Un equipo del inventario, como está HOY: su sitio, su puesto (station_code,
 * measurement, rol) y el estado que la base deduce de los dos (data V32). Null
 * es "sin puesto" o "sin ubicar", que son casos reales (lo retirado antes de
 * V23 no tiene lugar conocido, y sin lugar no hay estado).
 */
export type Instrumento = {
  instrument_id: number;
  marca: string;
  modelo: string;
  serie: string;
  /**
   * dim.clases_equipo: analizador, meteorologia, calibrador, generador_cero y,
   * desde data V34, bomba.
   */
  clase: string;
  /** Si su clase mide: solo esas pasan a midiendo o a prueba. */
  mide: boolean;
  station_code: string | null;
  station_name: string | null;
  /** Null también en un puesto en uso (calibrador, generador). */
  measurement: string | null;
  /** El rol del puesto, o null si no ocupa ninguno. */
  rol: Rol | null;
  instalado_desde: string | null;
  sitio_code: string | null;
  sitio_nombre: string | null;
  sitio_tipo: string | null;
  ubicado_desde: string | null;
  /** El estado deducido (dim.estados_equipo), o null si no está ubicado. */
  estado: string | null;
  estado_desde: string | null;
  /**
   * El proveedor de mantenimiento que lo tiene (data V32): solo mientras está
   * en mantenimiento, y si se registró (en el laboratorio es optativo).
   */
  proveedor_id: number | null;
  proveedor: string | null;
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
  /**
   * El último movimiento vigente, se pueda anular o no: el que lo dejó donde
   * está. En mantenimiento, la salida que abre su mantenimiento (data V34).
   */
  movimiento_vigente_id: number | null;
  /** Una bomba en uso: el equipo donde está montada (data V34). */
  montado_en_id: number | null;
  montado_en: string | null;
  /** Un equipo que mide: la bomba que tiene montada. */
  bomba_id: number | null;
  bomba: string | null;
  /** Su mantenimiento abierto, si tiene (el último). */
  mantenimiento_abierto_id: number | null;
};

/**
 * Lo que el log tiene escrito. Desde V32 un cambio de estado se escribe como
 * instalación, mudanza, retiro o traslado (`ubicacion`); los `cambio_estado`
 * son los declarados antes de V32.
 */
export type TipoEnLog =
  | "alta"
  | "instalacion"
  | "mudanza"
  | "retiro"
  | "ubicacion"
  | "cambio_estado"
  | "baja"
  | "anulacion";

/** Un puesto de un movimiento: la estación, el contaminante (null en uso) y el rol. */
export type Puesto = {
  station_code: string;
  measurement: string | null;
  rol: Rol;
};

/** Una fila del log (inventario.v_movimiento). */
export type Movimiento = {
  movimiento_id: number;
  tipo: TipoEnLog;
  instrument_id: number;
  marca: string | null;
  modelo: string | null;
  serie: string | null;
  /** Cuándo pasó en la estación. Null en una anulación: no pasó, se registró. */
  instante: string | null;
  /** El puesto de donde sale y al que va. */
  origen: Puesto | null;
  destino: Puesto | null;
  /** Los sitios (V23). En los movimientos de V22, el de la cabina. */
  origen_sitio: string | null;
  destino_sitio: string | null;
  /**
   * El estado escrito en el movimiento: el declarado en un cambio de estado de
   * antes de V32, y de_baja en una baja.
   */
  estado: string | null;
  /**
   * En qué estado quedó el equipo después de este movimiento (data V32, lo
   * deduce la base). Null en una anulación y en lo anulado.
   */
  estado_resultante: string | null;
  /** El proveedor de mantenimiento con el que quedó (data V32). */
  proveedor_id: number | null;
  proveedor: string | null;
  /**
   * En un recambio, el movimiento del que entró: este no se anula solo, se
   * anula con aquel.
   */
  provocado_por: number | null;
  /** Una bomba: el equipo donde estaba montada y donde quedó (data V34). */
  origen_montado_en: string | null;
  destino_montado_en: string | null;
  /** El mantenimiento que abrió esta salida, o el que cerró esta vuelta. */
  abre_mantenimiento_id: number | null;
  cierra_mantenimiento_id: number | null;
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
 * (el depósito, en el predio de CIFA), pero la historia lo sigue nombrando.
 */
export type Sitio = {
  sitio_code: string;
  nombre: string;
  tipo: string;
  activo: boolean;
  /** La estación de una cabina (dim.stations.site_id); null en los demás. */
  station_code: string | null;
};
export type Estado = {
  estado: string;
  nombre: string;
  descripcion: string;
  final: boolean;
  /** false: solo aparece en los cambios de estado de antes de V32 (operativo). */
  deducido: boolean;
};
export type Clase = { clase: string; nombre: string; mide: boolean };
/** Un tipo de mantenimiento (dim.tipos_mantenimiento, data V34). */
export type TipoMantenimientoInfo = {
  tipo: TipoMantenimiento;
  nombre: string;
  descripcion: string;
  /** Si puede ser de un equipo, de un sitio, o de los dos. */
  de_equipo: boolean;
  de_sitio: boolean;
  /** Se hace con un calibrador o generador de cero y cilindros. */
  con_patron: boolean;
  /** Empieza y termina en el mismo instante (la configuración). */
  instantaneo: boolean;
};

export type CatalogoInventario = {
  estaciones: { station_code: string; station_name: string }[];
  /** Las tablas de bronze: un equipo por measurement (co, nox, meteo...). */
  measurements: string[];
  /** dim.models; el id lo usan los modelos compatibles de un repuesto (V31). */
  modelos: {
    model_id: number;
    marca: string;
    modelo: string;
    clase: string;
    /**
     * Qué puede medir (data V32, `dim.models.measurements`): uno casi siempre,
     * pm10 y pm25 los de material particulado. Null si nadie lo relevó: se
     * ofrecen todos y la base no restringe.
     */
    measurements: string[] | null;
  }[];
  /** Los vocabularios de V23, en su orden (cabinas primero). */
  sitios: Sitio[];
  estados: Estado[];
  clases: Clase[];
  /** Los tipos de mantenimiento, en su orden (data V34). */
  tipos_mantenimiento: TipoMantenimientoInfo[];
};

// Los validadores de base, para los cilindros y los repuestos (V30, V31), que
// tienen sus propios modelos en lib/inventario/cilindros y repuestos.
export {
  codigo as CodigoSchema,
  instante as InstanteSchema,
  motivo as MotivoSchema,
};
