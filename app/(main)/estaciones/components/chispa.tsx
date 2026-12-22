import { camino, type Serie, tramos } from "./curvas";
import { TONO } from "./estado";

const ANCHO = 200;
const ALTO = 34;

/**
 * La curva chica de una tarjeta: solo la forma de lo que pasó, sin ejes. La
 * escala sale del aire medido y no de la calibración, y nunca se acerca más que
 * a la mitad del valor: si no, el ruido de un valor quieto parecía una montaña.
 */
export function Chispa({ serie, codigo }: { serie: Serie; codigo: string }) {
  const valores = serie.valores[codigo] ?? [];
  const aire = valores.filter(
    (v, i): v is number => v != null && serie.estados[i] !== "calibracion",
  );
  const base = aire.length ? aire : valores.filter((v) => v != null);
  if (!base.length) return null;
  const min = Math.min(...base);
  const max = Math.max(...base);
  const medio = (min + max) / 2;
  const rango = Math.max(max - min, Math.abs(medio) / 2, 1e-9);
  const piso = medio - rango / 2;
  const punto = (i: number): [number, number] => [
    (i * ANCHO) / Math.max(1, valores.length - 1),
    Math.min(
      ALTO - 1.5,
      Math.max(2, ALTO - 5 - (((valores[i] ?? 0) - piso) / rango) * (ALTO - 8)),
    ),
  ];
  return (
    <svg
      viewBox={`0 0 ${ANCHO} ${ALTO}`}
      preserveAspectRatio="none"
      aria-hidden="true"
      className="block size-full overflow-visible"
    >
      {tramos(valores, serie.estados).map((t) => {
        const puntos = Array.from({ length: t.hasta - t.desde + 1 }, (_, k) =>
          punto(t.desde + k),
        );
        const d = camino(puntos);
        const color = TONO[t.estado].linea;
        return (
          <g key={`${t.estado}-${t.desde}`}>
            {puntos.length > 1 && (
              <path
                d={`${d}L${puntos[puntos.length - 1][0]} ${ALTO}L${puntos[0][0]} ${ALTO}Z`}
                fill={color}
                fillOpacity={0.1}
              />
            )}
            <path
              d={d}
              fill="none"
              stroke={color}
              strokeWidth={1.75}
              strokeLinejoin="round"
              strokeLinecap="round"
              vectorEffect="non-scaling-stroke"
            />
          </g>
        );
      })}
    </svg>
  );
}
