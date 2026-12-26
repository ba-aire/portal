/**
 * @file Los últimos 14 días de una estación y los límites de las normas, para el
 * gráfico diario de /estaciones (BAIRE-164). Tipos y funciones puras: las
 * consultas están en dias-repository.ts.
 *
 * Un límite solo se compara con un promedio de SU ventana, así que cada día tiene
 * tres valores, los mismos que cuenta `reporte.mensual_excedencias` en data:
 *  - 24h: el promedio diario de 00 a 00 (gold.v_daily);
 *  - 8h: el máximo de las medias móviles de 8 h que TERMINAN en el día;
 *  - 1h: el máximo de sus promedios horarios.
 * Son datos validados: entran solo las ventanas válidas (75 %) de gold.
 */
import { HORA_MS } from "./historia";

export const DIAS = 14;
const DIA_MS = 24 * HORA_MS;
/** Argentina no tiene horario de verano desde 2009. */
const DESFASE_MS = 3 * HORA_MS;

export const VENTANAS = ["24h", "8h", "1h"] as const;
export type Ventana = (typeof VENTANAS)[number];

export interface Limite {
  /** Distingue un límite de otro del mismo parámetro. */
  id: string;
  parametro: string;
  /** «Res. 68/APRA/21, etapa 3». */
  norma: string;
  ventana: Ventana;
  /** En la unidad del parámetro. */
  valor: number;
}

export interface Dias {
  /** AAAA-MM-DD, del más viejo a ayer. */
  fechas: string[];
  /** Ventana → parameter_code → un valor por día; null sin datos suficientes. */
  valores: Record<Ventana, Record<string, Array<number | null>>>;
  /** En el orden en que se ofrecen. */
  limites: Limite[];
}

/** Los 14 días cerrados: hasta las 00 de hoy, hora argentina. */
export function rangoDias(ahora: Date): { desde: Date; hasta: Date } {
  const hoy =
    Math.floor((ahora.getTime() - DESFASE_MS) / DIA_MS) * DIA_MS + DESFASE_MS;
  return { desde: new Date(hoy - DIAS * DIA_MS), hasta: new Date(hoy) };
}

export const fechasDesde = (desde: Date): string[] =>
  Array.from({ length: DIAS }, (_, i) =>
    new Date(desde.getTime() + i * DIA_MS - DESFASE_MS)
      .toISOString()
      .slice(0, 10),
  );

export interface FilaDia {
  ventana: Ventana;
  parametro: string;
  fecha: string;
  valor: number;
}

/** Un lugar por día, aunque no haya fila. */
export function valoresPorDia(
  filas: FilaDia[],
  fechas: string[],
): Dias["valores"] {
  const r: Dias["valores"] = { "24h": {}, "8h": {}, "1h": {} };
  for (const f of filas) {
    const i = fechas.indexOf(f.fecha);
    if (i === -1) continue;
    r[f.ventana][f.parametro] ??= new Array(DIAS).fill(null);
    r[f.ventana][f.parametro][i] = f.valor;
  }
  return r;
}

export interface FilaLimite {
  autoridad: string;
  norma: string;
  parametro: string;
  ventana: Ventana;
  /** La unidad del parámetro en gold: ppm, ppb o ug/m3. */
  unidad: string;
  valorVol: number | null;
  unidadVol: string | null;
  valorMasa: number | null;
  unidadMasa: string | null;
}

/** Cuántas unidades de gold hay en una de la norma; solo prefijos (mili, micro). */
const FACTOR: Record<string, Record<string, number>> = {
  ppb: { ppb: 1, ppm: 1000 },
  ppm: { ppm: 1, ppb: 0.001 },
  "ug/m3": { "µg/m³": 1, "mg/m³": 1000 },
};

/**
 * El límite en la unidad del parámetro, o null. Un gas que la norma publica solo
 * en masa (la OMS) queda afuera: pasarlo a ppb depende de una temperatura y una
 * presión que esa norma no fija acá.
 */
export function enUnidadDelParametro(f: FilaLimite): number | null {
  const factores = FACTOR[f.unidad] ?? {};
  for (const [valor, unidad] of [
    [f.valorVol, f.unidadVol],
    [f.valorMasa, f.unidadMasa],
  ] as const) {
    const factor = unidad == null ? undefined : factores[unidad];
    if (valor != null && factor != null)
      return Number((valor * factor).toPrecision(12));
  }
  return null;
}

/** «Res. 68/APRA/21 Anexo I (etapa 3)» → «Res. 68/APRA/21, etapa 3». */
export function nombreNorma(autoridad: string, norma: string): string {
  if (autoridad === "EPA") return "EPA NAAQS";
  if (autoridad === "OMS") return "OMS 2021";
  return norma.replace(/ Anexo [IVX]+/, "").replace(/ \((etapa \d+)\)/, ", $1");
}

/** Primero lo que rige en la Ciudad y en el país; las guías de afuera, al final. */
const ORDEN = ["Res. 68", "Dec. 198", "Ley 20284", "OMS", "EPA"];
const lugar = (norma: string) => {
  const i = ORDEN.findIndex((p) => norma.startsWith(p));
  return i === -1 ? ORDEN.length : i;
};

export function limitesDe(filas: FilaLimite[]): Limite[] {
  return filas
    .flatMap((f) => {
      const valor = enUnidadDelParametro(f);
      const norma = nombreNorma(f.autoridad, f.norma);
      return valor == null
        ? []
        : [
            {
              id: `${norma}|${f.ventana}`,
              parametro: f.parametro,
              norma,
              ventana: f.ventana,
              valor,
            },
          ];
    })
    .sort(
      (a, b) =>
        lugar(a.norma) - lugar(b.norma) ||
        VENTANAS.indexOf(a.ventana) - VENTANAS.indexOf(b.ventana),
    );
}
