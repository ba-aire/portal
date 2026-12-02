import type {
  IcaCiudad,
  IcaColumnaBandas,
  IcaContaminante,
  IcaDiario,
  IcaEstacion,
  IcaMetodo,
  IcaRespuesta,
  Indice,
} from "./models";
import { fechaLocal, inicioCalendario, inicioDelDia } from "./presentacion";
import {
  type FilaEstacion,
  type FilaTramoEea,
  type FilaTramoEpa,
  fetchConversion,
  fetchEstacionesTipo,
  fetchIcaCategorias,
  fetchIcaDiario,
  fetchIcaEstaciones,
  fetchNombresDeParametros,
  fetchTramosEea,
  fetchTramosEpa,
} from "./repository";

// La vista devuelve tres arreglos paralelos (códigos, categorías, subíndices),
// ya ordenados del peor al mejor. Acá se cosen en una lista, con el nombre para
// mostrar de cada contaminante.
function contaminantesDe(
  fila: FilaEstacion,
  nombres: Record<string, string>,
): IcaContaminante[] {
  // El detalle de concentraciones viene aparte y sin orden: se busca por código.
  const detalle = new Map(
    (fila.concentraciones ?? []).map((d) => [d.parameter_code, d]),
  );
  return (fila.contaminantes ?? []).map((codigo, i) => {
    const d = detalle.get(codigo);
    return {
      parameter_code: codigo,
      nombre: nombres[codigo] ?? codigo,
      categoria: fila.categorias?.[i] ?? 0,
      subindice: fila.subindices?.[i] ?? null,
      ventana: d?.ventana ?? null,
      concentracion: d?.concentracion ?? null,
      unidad: d?.unidad ?? null,
      medido: d?.medido ?? null,
      unidad_medida: d?.unidad_medida ?? null,
    };
  });
}

function aEstacion(
  fila: FilaEstacion,
  nombres: Record<string, string>,
): IcaEstacion {
  return {
    station_code: fila.station_code,
    station_name: fila.station_name,
    latitude: fila.latitude,
    longitude: fila.longitude,
    station_type: fila.station_type,
    station_zone: fila.station_zone,
    station_description: fila.station_description,
    ts_hour: fila.ts_hour ? fila.ts_hour.toISOString() : null,
    categoria: fila.categoria,
    categoria_nombre: fila.categoria_nombre,
    color_hex: fila.color_hex,
    valor: fila.valor,
    contaminante_principal: fila.contaminante_principal,
    contaminantes: contaminantesDe(fila, nombres),
    indice_completo: fila.indice_completo,
  };
}

// El índice de la Ciudad es el de la PEOR estación, no un promedio: es el
// criterio de "área de reporte" de la EPA, y el mismo de gold.v_ica_ciudad_horario.
//
// Se calcula acá, sobre las estaciones que se muestran, y no se lee de esa vista:
// cada estación trae SU última hora con índice, y no siempre es la misma (una
// puede estar una hora atrasada). Con la vista, la tarjeta de la Ciudad podría
// nombrar una hora en la que la peor estación de la pantalla todavía no figura.
//
// Gana la categoría más alta; a igual categoría, el AQI más alto (en el índice
// europeo no hay número y desempata el orden de la lista).
export function ciudadDe(estaciones: IcaEstacion[]): IcaCiudad | null {
  const conIndice = estaciones.filter((e) => e.categoria !== null);
  if (conIndice.length === 0) return null;

  const peor = conIndice.reduce((a, b) => {
    const ca = a.categoria ?? 0;
    const cb = b.categoria ?? 0;
    if (cb !== ca) return cb > ca ? b : a;
    return (b.valor ?? -1) > (a.valor ?? -1) ? b : a;
  });

  return {
    ts_hour: peor.ts_hour,
    categoria: peor.categoria ?? 0,
    categoria_nombre: peor.categoria_nombre,
    color_hex: peor.color_hex,
    valor: peor.valor,
    station_code: peor.station_code,
    station_name: peor.station_name,
    contaminante_principal: peor.contaminante_principal,
    n_estaciones: conIndice.length,
  };
}

/**
 * El índice de cada estación y de la Ciudad. `hora` es el inicio de una hora:
 * sin ella, la última de cada estación (lo que se ve al entrar).
 */
export async function getIca(
  indice: Indice,
  hora: Date | null = null,
): Promise<IcaRespuesta> {
  const [filas, categorias, nombres] = await Promise.all([
    fetchIcaEstaciones(indice, hora),
    fetchIcaCategorias(indice),
    fetchNombresDeParametros(),
  ]);
  const estaciones = filas.map((f) => aEstacion(f, nombres));

  return {
    indice,
    hora: hora ? hora.toISOString() : null,
    ciudad: ciudadDe(estaciones),
    estaciones,
    categorias,
  };
}

// --- Cómo se calcula ----------------------------------------------------------

// El orden de las columnas es el de la tabla de cada documento, no el
// alfabético de la base: la Tabla 6 del TAD va O₃, PM₂.₅, PM₁₀, CO, SO₂, NO₂,
// y la 5.2 del informe de la EEA, PM₂.₅, PM₁₀, O₃, NO₂, SO₂.
const ORDEN_EPA = ["o3", "pm25", "pm10", "co", "so2", "no2"];
const ORDEN_EEA = ["pm25", "pm10", "o3", "no2", "so2"];
// Dentro de un contaminante: la ventana principal primero (la de 8 h del ozono
// antes que la de 1 h, la horaria del SO₂ antes que la de 24 h).
const ORDEN_VENTANA = ["8h", "1h", "24h"];

function posicion(orden: string[], valor: string): number {
  const i = orden.indexOf(valor);
  return i === -1 ? orden.length : i;
}

export function columnasEpa(filas: FilaTramoEpa[]): IcaColumnaBandas[] {
  const columnas = new Map<string, IcaColumnaBandas>();
  for (const f of filas) {
    const clave = `${f.parameter_code}|${f.window_code}`;
    let col = columnas.get(clave);
    if (!col) {
      col = {
        parameter_code: f.parameter_code,
        nombre: f.nombre,
        ventana: f.window_code,
        unidad: f.unidad,
        tramos: [],
      };
      columnas.set(clave, col);
    }
    col.tramos.push({
      categoria: f.categoria,
      desde: f.c_lo,
      hasta: f.c_hi,
      abierto: f.abierto,
    });
  }
  return [...columnas.values()].sort(
    (a, b) =>
      posicion(ORDEN_EPA, a.parameter_code) -
        posicion(ORDEN_EPA, b.parameter_code) ||
      posicion(ORDEN_VENTANA, a.ventana) - posicion(ORDEN_VENTANA, b.ventana),
  );
}

export function columnasEea(filas: FilaTramoEea[]): IcaColumnaBandas[] {
  const columnas = new Map<string, IcaColumnaBandas>();
  for (const f of filas) {
    let col = columnas.get(f.parameter_code);
    if (!col) {
      col = {
        parameter_code: f.parameter_code,
        nombre: f.nombre,
        ventana: "1h",
        unidad: f.unidad,
        tramos: [],
      };
      columnas.set(f.parameter_code, col);
    }
    col.tramos.push({
      categoria: f.categoria,
      desde: f.c_lo,
      hasta: f.c_hi,
      abierto: f.c_hi === null,
    });
  }
  return [...columnas.values()].sort(
    (a, b) =>
      posicion(ORDEN_EEA, a.parameter_code) -
      posicion(ORDEN_EEA, b.parameter_code),
  );
}

/**
 * Lo que muestra el modal "Cómo se calcula": las categorías, la tabla de
 * cortes del índice tal como la aplica data y, en el europeo, la conversión de
 * ppb a µg/m³. Los textos y las fuentes son fijos (lib/ica/metodo.ts).
 */
export async function getMetodo(indice: Indice): Promise<IcaMetodo> {
  if (indice === "EPA") {
    const [categorias, tramos, estaciones] = await Promise.all([
      fetchIcaCategorias("EPA"),
      fetchTramosEpa(),
      fetchEstacionesTipo(),
    ]);
    return {
      indice,
      categorias,
      columnas: columnasEpa(tramos),
      conversion: [],
      estaciones,
    };
  }
  const [categorias, tramos, conversion, estaciones] = await Promise.all([
    fetchIcaCategorias("EEA"),
    fetchTramosEea(),
    fetchConversion(),
    fetchEstacionesTipo(),
  ]);
  return {
    indice,
    categorias,
    columnas: columnasEea(tramos),
    conversion,
    estaciones,
  };
}

// --- Calendario de una estación ------------------------------------------------

/**
 * El índice diario de una estación para el calendario de su popup: las
 * SEMANAS_CALENDARIO semanas que terminan en la de hoy. Solo los días cerrados
 * que tienen índice; la grilla (qué día falta, cuál no cerró) la arma el
 * cliente con semanasCalendario().
 */
export async function getIcaDiario(
  indice: Indice,
  estacion: string,
  ahora: Date = new Date(),
): Promise<IcaDiario> {
  const hoy = fechaLocal(ahora);
  const desde = inicioCalendario(hoy);
  const [filas, nombres] = await Promise.all([
    fetchIcaDiario(indice, estacion, inicioDelDia(desde)),
    fetchNombresDeParametros(),
  ]);
  return {
    indice,
    estacion,
    desde,
    hoy,
    dias: filas.map((f) => ({
      ...f,
      contaminante_nombre: f.contaminante_principal
        ? (nombres[f.contaminante_principal] ?? f.contaminante_principal)
        : null,
    })),
  };
}
