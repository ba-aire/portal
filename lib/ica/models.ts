import { z } from "zod";

// Los dos índices que calcula ba-aire/data (gold.v_ica_*, columna `indice`):
//   EPA  el AQI de Estados Unidos: número de 0 a 500+ y seis categorías.
//   EEA  el European Air Quality Index: seis categorías, sin número.
// NO SE MEZCLAN: la categoría 3 de uno y la 3 del otro no dicen lo mismo. Por eso
// toda consulta lleva el índice, y este enum es la puerta: lo que no esté acá no
// llega a la base.
export const IndiceEnum = z.enum(["EPA", "EEA"]);
export type Indice = z.infer<typeof IndiceEnum>;

export const INDICES: Record<Indice, { nombre: string; descripcion: string }> =
  {
    EPA: {
      nombre: "AQI (EPA)",
      descripcion:
        "Índice de Estados Unidos. Número de 0 a 500: PM por NowCast, O₃ y CO por media móvil de 8 h, NO₂ y SO₂ horarios.",
    },
    EEA: {
      nombre: "Índice europeo (EEA)",
      descripcion:
        "Índice de la Agencia Europea de Medio Ambiente. Categoría sin número, sobre la concentración de la última hora. No incluye CO.",
    },
  };

/** Un contaminante dentro del índice de una estación, del peor al mejor. */
export type IcaContaminante = {
  parameter_code: string;
  nombre: string;
  categoria: number;
  /** El subíndice AQI. null en el índice europeo, que no tiene número. */
  subindice: number | null;
  /**
   * La concentración que entró al índice, como la da
   * gold.v_ica_horario_contaminante: en la EPA, la de la ventana de ese
   * contaminante (NowCast, móvil de 8 h, horaria o de 24 h) en su unidad; en la
   * europea, la de la hora pasada a µg/m³. null si la vista no la trajo.
   */
  ventana: string | null;
  concentracion: number | null;
  unidad: string | null;
  /**
   * El promedio de la hora tal como se mide (gold.v_hourly), en la unidad del
   * analizador: ppb o ppm en los gases, µg/m³ en el material particulado. En el
   * índice europeo es lo que se convirtió a µg/m³.
   */
  medido: number | null;
  unidad_medida: string | null;
};

export type IcaEstacion = {
  station_code: string;
  station_name: string;
  latitude: number | null;
  longitude: number | null;
  station_type: string | null;
  station_zone: string | null;
  station_description: string | null;
  /** Inicio de la hora del índice (ISO). null = sin índice en la ventana. */
  ts_hour: string | null;
  categoria: number | null;
  categoria_nombre: string | null;
  color_hex: string | null;
  /** El AQI. null en el índice europeo y cuando no hay índice. */
  valor: number | null;
  contaminante_principal: string | null;
  contaminantes: IcaContaminante[];
  /** false = faltan contaminantes para el tipo de estación. null = sin clasificar. */
  indice_completo: boolean | null;
};

export type IcaCategoria = {
  categoria: number;
  nombre: string;
  color_hex: string | null;
};

/** La Ciudad: la peor de las estaciones que tienen índice. */
export type IcaCiudad = {
  /** La hora del índice de esa estación (ISO, inicio de la hora). */
  ts_hour: string | null;
  categoria: number;
  categoria_nombre: string | null;
  color_hex: string | null;
  valor: number | null;
  station_code: string;
  station_name: string;
  contaminante_principal: string | null;
  n_estaciones: number;
};

export type IcaRespuesta = {
  indice: Indice;
  /**
   * La hora pedida (ISO, inicio de la hora). null = la última hora de cada
   * estación dentro de la ventana, que es lo que se ve al entrar.
   */
  hora: string | null;
  ciudad: IcaCiudad | null;
  estaciones: IcaEstacion[];
  categorias: IcaCategoria[];
};

// --- Calendario de una estación (índice diario) --------------------------------

/** Un día del índice diario de una estación (gold.v_ica_diario). */
export type IcaDia = {
  /** Día local, "AAAA-MM-DD". */
  dia: string;
  categoria: number;
  categoria_nombre: string | null;
  color_hex: string | null;
  /** El AQI diario. null en el índice europeo. */
  valor: number | null;
  contaminante_principal: string | null;
  /** Nombre para mostrar del contaminante principal (dim.parameters). */
  contaminante_nombre: string | null;
  indice_completo: boolean | null;
};

export type IcaDiario = {
  indice: Indice;
  estacion: string;
  /** Primer día del calendario: el lunes de cuatro semanas antes de esta. */
  desde: string;
  /** Hoy, en hora local ("AAAA-MM-DD"): el último día del calendario. */
  hoy: string;
  /** Los días cerrados que tienen índice, en orden. */
  dias: IcaDia[];
};

// --- Cómo se calcula (el modal de información) --------------------------------

/**
 * Un tramo de la tabla de un índice, en una columna (contaminante y ventana),
 * con los números que imprime el documento: "9,1–35,4" es desde 9,1 hasta
 * 35,4. El último tramo es abierto ("225,5+" en la EPA, "> 140" en la EEA).
 */
export type IcaTramo = {
  categoria: number;
  /** Como en la base ("0.070", "9.1"): con los decimales que imprime la tabla. */
  desde: string;
  /** null en el último tramo del índice europeo, que no tiene tope. */
  hasta: string | null;
  abierto: boolean;
};

/** Una columna de la tabla de bandas: un contaminante en una ventana. */
export type IcaColumnaBandas = {
  parameter_code: string;
  nombre: string;
  /** "8h", "1h", "24h". */
  ventana: string;
  unidad: string;
  tramos: IcaTramo[];
};

/** La conversión de un gas de ppb a µg/m³ del índice europeo. */
export type IcaConversion = {
  parameter_code: string;
  nombre: string;
  /** g/mol. */
  masa_molar: number;
  temperatura_k: number;
  presion_kpa: number;
  /** µg/m³ por ppb, calculado por indice.a_ugm3() de airedb. */
  factor: number;
};

/** Una estación de la red con su tipo (clasificación de data, dim.stations). */
export type IcaEstacionTipo = {
  station_code: string;
  station_name: string;
  /** "transito", "industrial" o "fondo". null = sin clasificar. */
  station_type: string | null;
};

export type IcaMetodo = {
  indice: Indice;
  categorias: IcaCategoria[];
  columnas: IcaColumnaBandas[];
  /** Solo en el índice europeo. */
  conversion: IcaConversion[];
  /** Las estaciones por tipo: qué contaminantes necesita un índice completo. */
  estaciones: IcaEstacionTipo[];
};
