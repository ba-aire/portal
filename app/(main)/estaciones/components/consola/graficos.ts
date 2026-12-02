/**
 * @file Cuentas puras de las tarjetas de /estaciones (BAIRE-93): formato de
 * valores, rótulos con subíndice y los trazos SVG de las curvas.
 */

/** Coma decimal, siempre los mismos decimales, nunca "-0"; "s/d" sin dato. */
export function formatoValor(
  valor: number | null | undefined,
  decimales: number,
): string {
  if (valor == null || !Number.isFinite(valor)) return "s/d";
  const r = Number(valor.toFixed(decimales));
  return (r === 0 ? 0 : r).toLocaleString("es-AR", {
    minimumFractionDigits: decimales,
    maximumFractionDigits: decimales,
    // Sin separador de miles: "1.013 hPa" se lee como un decimal.
    useGrouping: false,
  });
}

const SUB: Record<string, string> = {
  "₀": "0",
  "₁": "1",
  "₂": "2",
  "₃": "3",
  "₄": "4",
  "₅": "5",
  "₆": "6",
  "₇": "7",
  "₈": "8",
  "₉": "9",
  ₓ: "x",
  ".": ".",
};

/**
 * "PM₂.₅" → { base: "PM", sub: "2.5" }. El subíndice se dibuja en la fuente
 * proporcional y más chico: en la monoespaciada el punto de PM2.5 ocupaba una
 * celda entera, y algunas fuentes no tienen los glifos de subíndice.
 */
export function partir(rotulo: string): { base: string; sub: string } {
  const chars = [...rotulo];
  const i = chars.findIndex((c) => c !== "." && SUB[c]);
  if (i < 0) return { base: rotulo, sub: "" };
  return {
    base: chars.slice(0, i).join(""),
    sub: chars
      .slice(i)
      .map((c) => SUB[c] ?? c)
      .join(""),
  };
}

export interface Trazo {
  /** Path de la línea; vacío si no hay ningún valor. */
  linea: string;
  /** Path del área bajo la línea, cerrada contra el piso, tramo por tramo. */
  area: string;
  min: number | null;
  max: number | null;
}

/**
 * La curva de una serie sobre `ancho` × `alto` (con 3 de margen arriba y
 * abajo). Un null corta la línea: un minuto sin lecturas es un hueco, no una
 * recta que lo cruza.
 */
export function trazo(
  valores: Array<number | null>,
  ancho: number,
  alto: number,
): Trazo {
  const hay = valores.filter((v): v is number => v != null);
  if (hay.length === 0) return { linea: "", area: "", min: null, max: null };
  const min = Math.min(...hay);
  const max = Math.max(...hay);
  const k = max - min || 1;
  const n = valores.length;
  const x = (i: number) => (n > 1 ? (i * ancho) / (n - 1) : ancho / 2);
  const y = (v: number) => alto - 3 - ((v - min) / k) * (alto - 6);
  const f = (v: number) => v.toFixed(1);

  const tramos: Array<Array<[number, number]>> = [];
  let actual: Array<[number, number]> = [];
  valores.forEach((v, i) => {
    if (v == null) {
      if (actual.length) tramos.push(actual);
      actual = [];
    } else {
      actual.push([x(i), y(v)]);
    }
  });
  if (actual.length) tramos.push(actual);

  const linea = tramos
    .map((t) =>
      t.map(([px, py], j) => `${j ? "L" : "M"}${f(px)} ${f(py)}`).join(" "),
    )
    .join(" ");
  const area = tramos
    .filter((t) => t.length > 1)
    .map(
      (t) =>
        `M${f(t[0][0])} ${alto} ${t.map(([px, py]) => `L${f(px)} ${f(py)}`).join(" ")} L${f(t[t.length - 1][0])} ${alto} Z`,
    )
    .join(" ");
  return { linea, area, min, max };
}

const PUNTOS = [
  "N",
  "NNE",
  "NE",
  "ENE",
  "E",
  "ESE",
  "SE",
  "SSE",
  "S",
  "SSO",
  "SO",
  "OSO",
  "O",
  "ONO",
  "NO",
  "NNO",
];

/** 77° → "ENE". */
export function puntoCardinal(grados: number): string {
  const i = Math.round((((grados % 360) + 360) % 360) / 22.5) % 16;
  return PUNTOS[i];
}

/** "HH:MM" en hora argentina. */
export function horaMinuto(t: string | Date): string {
  return new Intl.DateTimeFormat("es-AR", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: "America/Argentina/Buenos_Aires",
  }).format(new Date(t));
}
