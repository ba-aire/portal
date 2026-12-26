/**
 * @file De las estadías vigentes y la última lectura de bronze, las tarjetas
 * de analizadores de /estaciones (BAIRE-93): una por instrumento, con el frente
 * de su modelo.
 *
 * La lista sale de cruzar las dos fuentes, no de una sola:
 *  - estadía y datos: el frente del modelo con sus valores;
 *  - estadía sin datos: el frente igual, en "sin datos" (el equipo está
 *    instalado y no transmite: es una alarma en sí);
 *  - datos sin estadía: un frente genérico con aviso. Una lectura sin
 *    instrumento registrado no desaparece (el mismo criterio que silver con
 *    `is_attributed = false`);
 *  - ninguna de las dos: no hay tarjeta.
 */
import type { InstrumentoVigente } from "./instrumentos";
import type { FullLocationData } from "./models";

/** Measurements de analizadores, en el orden en que se muestran. */
export const MEASUREMENTS_ANALIZADOR = [
  "nox",
  "co",
  "so2",
  "o3",
  "pm10",
  "pm25",
] as const;
export type MeasurementAnalizador = (typeof MEASUREMENTS_ANALIZADOR)[number];

/** Estado del frente: decide LEDs, barras y colores de la pantalla. */
export type EstadoFrente = "ok" | "alarma" | "calibracion" | "sindatos";

export interface Lectura {
  /** La columna de bronze, igual al parameter_code: no, no2, nox, co... */
  codigo: string;
  /** Rótulo con subíndices Unicode (NO₂, PM₂.₅). */
  parametro: string;
  unidad: string;
  decimales: number;
  valor: number | null;
}

export interface TarjetaAnalizador {
  measurement: MeasurementAnalizador;
  /** `MARCA_MODELO` de dim.models, o null si no hay estadía vigente. */
  clave: string | null;
  instrumento: InstrumentoVigente | null;
  lecturas: Lectura[];
  estado: EstadoFrente;
  /** El status crudo de bronze (k, a, z...), o null sin lectura. */
  status: string | null;
  /** Lo que muestra la pantalla en el lugar del modo (SAMPLE, ZERO, SPAN...). */
  modo: string;
  /** Instante de la última lectura, o null si no hay. */
  hora: Date | null;
  /** Lo mismo, aunque esa lectura ya haya vencido: «Sin lectura hace 8 min». */
  ultima: Date | null;
}

type Campo = keyof FullLocationData;

const PARAMETROS: Record<
  MeasurementAnalizador,
  (Omit<Lectura, "valor"> & { campo: Campo })[]
> = {
  co: [
    {
      codigo: "co",
      parametro: "CO",
      unidad: "ppm",
      decimales: 2,
      campo: "co_mean",
    },
  ],
  nox: [
    {
      codigo: "no",
      parametro: "NO",
      unidad: "ppb",
      decimales: 1,
      campo: "no_mean",
    },
    {
      codigo: "no2",
      parametro: "NO₂",
      unidad: "ppb",
      decimales: 1,
      campo: "no2_mean",
    },
    {
      codigo: "nox",
      parametro: "NOₓ",
      unidad: "ppb",
      decimales: 1,
      campo: "nox_mean",
    },
  ],
  o3: [
    {
      codigo: "o3",
      parametro: "O₃",
      unidad: "ppb",
      decimales: 1,
      campo: "o3_mean",
    },
  ],
  so2: [
    {
      codigo: "so2",
      parametro: "SO₂",
      unidad: "ppb",
      decimales: 1,
      campo: "so2_mean",
    },
  ],
  pm10: [
    {
      codigo: "pm10",
      parametro: "PM₁₀",
      unidad: "µg/m³",
      decimales: 0,
      campo: "pm10_mean",
    },
  ],
  pm25: [
    {
      codigo: "pm25",
      parametro: "PM₂.₅",
      unidad: "µg/m³",
      decimales: 0,
      campo: "pm25_mean",
    },
  ],
};

const CAMPO_STATUS: Record<MeasurementAnalizador, Campo> = {
  co: "co_mean_status",
  nox: "nox_mean_status",
  o3: "o3_mean_status",
  so2: "so2_mean_status",
  pm10: "pm10_mean_status",
  pm25: "pm25_mean_status",
};

/**
 * El status crudo de bronze (core/status.py del colector) al estado del frente.
 * `v` está deprecado y equivale a `k`; `c` ya no se emite, pero en el histórico
 * era un error de conexión. Null es que no hay lectura en la ventana o venció
 * (service.ts la anula pasados 2 minutos).
 */
export function estadoDeStatus(status: string | null | undefined): {
  estado: EstadoFrente;
  modo: string;
} {
  switch (status) {
    case "k":
    case "v":
      return { estado: "ok", modo: "SAMPLE" };
    case "a":
    case "c":
      return { estado: "alarma", modo: "SAMPLE" };
    case "z":
      return { estado: "calibracion", modo: "ZERO" };
    case "s":
      return { estado: "calibracion", modo: "SPAN" };
    case "m":
      return { estado: "calibracion", modo: "MANT." };
    case "w":
      return { estado: "calibracion", modo: "WARM-UP" };
    case null:
    case undefined:
      return { estado: "sindatos", modo: "SIN DATOS" };
    default:
      // Un status desconocido no se presenta como medición normal.
      return { estado: "alarma", modo: status.toUpperCase() };
  }
}

export const claveModelo = (i: InstrumentoVigente) => `${i.marca}_${i.modelo}`;

export function tarjetasDeEstacion(
  instrumentos: InstrumentoVigente[],
  data: FullLocationData,
): TarjetaAnalizador[] {
  const porMeasurement = new Map(instrumentos.map((i) => [i.measurement, i]));
  return MEASUREMENTS_ANALIZADOR.flatMap((m) => {
    const instrumento = porMeasurement.get(m) ?? null;
    const status = data[CAMPO_STATUS[m]] as string | null | undefined;
    if (!instrumento && status == null) return [];
    const { estado, modo } = estadoDeStatus(status);
    const ts = data.timestamps[m];
    return [
      {
        measurement: m,
        clave: instrumento ? claveModelo(instrumento) : null,
        instrumento,
        lecturas: PARAMETROS[m].map((p) => ({
          codigo: p.codigo,
          parametro: p.parametro,
          unidad: p.unidad,
          decimales: p.decimales,
          valor:
            estado === "sindatos" ? null : (data[p.campo] as number | null),
        })),
        estado,
        status: status ?? null,
        modo,
        hora: estado === "sindatos" || !ts ? null : new Date(ts),
        ultima: ts ? new Date(ts) : null,
      },
    ];
  });
}
