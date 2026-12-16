/**
 * @file Cuentas puras de /estaciones (BAIRE-93): el formato de los valores y
 * los trazos SVG de las curvas de la vista Detallada.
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
 * recta que lo cruza. Con `escala`, varias series comparten el mismo eje (NO,
 * NO₂ y NOₓ); sin ella, va de su mínimo a su máximo.
 */
export function trazo(
  valores: Array<number | null>,
  ancho: number,
  alto: number,
  escala?: { min: number; max: number },
): Trazo {
  const hay = valores.filter((v): v is number => v != null);
  if (hay.length === 0) return { linea: "", area: "", min: null, max: null };
  const min = escala?.min ?? Math.min(...hay);
  const max = escala?.max ?? Math.max(...hay);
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

  // Un punto suelto (entre dos minutos sin lectura) es un segmento de largo
  // cero: con stroke-linecap round se ve como un punto.
  const linea = tramos
    .map((t) =>
      t.length === 1
        ? `M${f(t[0][0])} ${f(t[0][1])} L${f(t[0][0])} ${f(t[0][1])}`
        : t.map(([px, py], j) => `${j ? "L" : "M"}${f(px)} ${f(py)}`).join(" "),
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
