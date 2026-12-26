import { z } from "zod";
import { CodigoSchema, InstanteSchema, MotivoSchema } from "../models";

// Los repuestos (data V31, BAIRE-114): un catálogo (marca del fabricante del
// repuesto, número de parte, descripción, unidad en que se cuenta y con qué
// modelos de dim.models sirve) y un libro de stock por sitio. No tienen número
// de serie: se cuentan. El stock no se guarda: es la suma del libro, y la base
// no deja que quede negativo en ningún momento.
//
// El portal registra ingresos, traslados y ajustes (un conteo que no coincide
// con el libro). Los consumos se van a registrar desde el mantenimiento, no
// desde esta vista. Se escribe solo por las funciones de `inventario`.

export const RepuestoIdSchema = z.coerce.number().int().positive();
export const MovimientoStockIdSchema = z.coerce.number().int().positive();

const cantidad = z
  .number({ message: "Falta la cantidad" })
  .positive("La cantidad tiene que ser mayor que cero");

// ---- Catálogo ------------------------------------------------------------------

export const RepuestoSchema = z.object({
  /** La marca del repuesto, no la del equipo donde va. */
  marca: z
    .string()
    .trim()
    .min(1, "Falta la marca")
    .max(100, "La marca no puede pasar de 100 caracteres"),
  numero_parte: z
    .string()
    .trim()
    .min(1, "Falta el número de parte")
    .max(100, "El número de parte no puede pasar de 100 caracteres"),
  descripcion: z
    .string()
    .trim()
    .min(3, "La descripción necesita al menos 3 caracteres")
    .max(500, "La descripción no puede pasar de 500 caracteres"),
  /** En qué se cuenta: unidad, rollo, metro, caja, juego... */
  unidad: z
    .string()
    .trim()
    .min(1, "Falta la unidad")
    .max(20, "La unidad no puede pasar de 20 caracteres"),
  /** Los modelos de dim.models con que sirve. Vacío: genérico. */
  model_ids: z
    .array(z.number().int().positive())
    .max(200)
    .transform((ids) => [...new Set(ids)]),
});
export type RepuestoPedido = z.infer<typeof RepuestoSchema>;

// ---- Movimientos de stock ----------------------------------------------------------
//   ingreso   entra en un sitio (compra, donación), con su proveedor si se sabe
//   traslado  pasa de un sitio a otro
//   ajuste    un conteo: se escribe lo contado y la base registra la diferencia

export const TIPOS_MOVIMIENTO_STOCK = [
  "ingreso",
  "traslado",
  "ajuste",
] as const;
export type TipoMovimientoStock = (typeof TIPOS_MOVIMIENTO_STOCK)[number];

const base = {
  repuesto_id: RepuestoIdSchema,
  instante: InstanteSchema,
  motivo: MotivoSchema,
};

export const MovimientoStockSchema = z.discriminatedUnion("tipo", [
  z.object({
    tipo: z.literal("ingreso"),
    sitio: CodigoSchema,
    cantidad,
    proveedor_id: z.number().int().positive().nullish(),
    ...base,
  }),
  z
    .object({
      tipo: z.literal("traslado"),
      origen: CodigoSchema,
      destino: CodigoSchema,
      cantidad,
      ...base,
    })
    .refine((t) => t.origen !== t.destino, {
      message: "El origen y el destino son el mismo sitio",
      path: ["destino"],
    }),
  z.object({
    tipo: z.literal("ajuste"),
    sitio: CodigoSchema,
    contado: z
      .number({ message: "Falta lo contado" })
      .min(0, "Lo contado no puede ser negativo"),
    ...base,
  }),
]);
export type MovimientoStockPedido = z.infer<typeof MovimientoStockSchema>;

export const AnularStockSchema = z.object({ motivo: MotivoSchema });

export const ListarMovimientosStockSchema = z.object({
  repuesto_id: RepuestoIdSchema,
});

// ---- Respuestas ------------------------------------------------------------------

/** Lo que hay de un repuesto en un sitio (inventario.v_stock): nunca cero. */
export type StockEnSitio = {
  sitio_code: string;
  sitio_nombre: string;
  sitio_tipo: string;
  cantidad: number;
  ultimo_movimiento: string;
};

/** Un repuesto del catálogo con su stock (inventario.v_repuestos y v_stock). */
export type Repuesto = {
  repuesto_id: number;
  marca: string;
  numero_parte: string;
  descripcion: string;
  unidad: string;
  /** "THERMO 42i", en el orden de dim.models. Vacío: genérico. */
  modelos: string[];
  model_ids: number[];
  cantidad_total: number;
  /** Por sitio, cabinas primero. Sin los sitios donde no hay. */
  stock: StockEnSitio[];
};

export type TipoEnLibro = TipoMovimientoStock | "consumo" | "anulacion";

/** Una fila del libro de un repuesto (inventario.v_stock_movimiento). */
export type MovimientoStock = {
  movimiento_id: number;
  tipo: TipoEnLibro;
  repuesto_id: number;
  /** Siempre positiva: el signo lo dan origen (sale) y destino (entra). */
  cantidad: number | null;
  /** Null en una anulación. */
  instante: string | null;
  origen_sitio_code: string | null;
  origen_sitio_nombre: string | null;
  destino_sitio_code: string | null;
  destino_sitio_nombre: string | null;
  proveedor: string | null;
  anula_a: number | null;
  motivo: string;
  registrado_por: string;
  registrado_en: string;
  procedencia: "portal" | "migracion";
  anulado: boolean;
  /**
   * Cualquier movimiento vigente salvo los de un mantenimiento (data V34), que
   * se anulan con él; la base lo rechaza si el saldo quedaría negativo.
   */
  anulable: boolean;
  /** El mantenimiento que usó, se llevó o devolvió el repuesto (data V34). */
  mantenimiento_id: number | null;
};
