"use client";

import { useEffect, useRef, useState } from "react";
import { ConSubindices } from "@/components/con-subindices";
import type {
  MeasurementAnalizador,
  TarjetaAnalizador,
} from "@/lib/location/frentes";
import type { EstadoMinuto, Historia } from "@/lib/location/historia";
import type { FullLocationData } from "@/lib/location/models";
import { cn } from "@/lib/utils";
import {
  ALARMA,
  acentoDe,
  CALIBRACION,
  CAMPO_STATUS,
  NOMBRE,
  SUPERFICIE,
  sinLectura,
  sombraConAcento,
  textoEstado,
} from "./compacta";
import { DET_FILA_ALTA, TEXTO } from "./escala";
import { MODELOS_FRENTE } from "./frentes/modelos";
import { formatoValor, trazo } from "./graficos";

/*
 * La vista Detallada (BAIRE-164, elegida sobre maquetas el 2026-12-16): una
 * fila por analizador, como un registrador de sala de control. A la izquierda
 * el código arriba, y abajo el valor y el estado; a lo ancho, la curva de la
 * última hora con una marca por minuto debajo. Todas las curvas comparten la escala de tiempo, así que
 * se comparan los equipos minuto a minuto; el eje va una sola vez, al pie.
 */

/** Los campos de bronze de cada measurement, en el orden de sus lecturas. */
const CAMPOS: Record<MeasurementAnalizador, string[]> = {
  co: ["co"],
  nox: ["no", "no2", "nox"],
  o3: ["o3"],
  so2: ["so2"],
  pm10: ["pm10"],
  pm25: ["pm25"],
};

export interface SerieFila {
  /** Una línea por lectura (NO, NO₂ y NOₓ son tres), del punto más viejo al actual. */
  lineas: Array<Array<number | null>>;
  /** El estado de cada punto: la barra de marcas y el color de la curva. */
  marcas: EstadoMinuto[];
  /** El BAM da un valor por hora: sus últimas 24 horas, no la última hora. */
  horaria: boolean;
}

/** La curva y las marcas de una fila, desde la historia (vacías sin ella). */
export function serieDeFila(
  t: TarjetaAnalizador,
  historia: Historia | null,
): SerieFila {
  const horaria = t.clave ? MODELOS_FRENTE[t.clave]?.familia === "bam" : false;
  if (horaria) {
    const horas = historia?.horas[t.measurement] ?? [];
    return {
      horaria,
      lineas: [horas.map((h) => h.valor)],
      marcas: horas.map((h) => (h.valor == null ? "nada" : "ok")),
    };
  }
  const minutos = historia?.minutos[t.measurement] ?? [];
  return {
    horaria,
    lineas: CAMPOS[t.measurement].map((c) =>
      minutos.map((m) => m.valores[c] ?? null),
    ),
    marcas: minutos.map((m) => m.estado),
  };
}

/**
 * Solo los tramos en un estado, para pintarlos encima de su color. Entra
 * también el punto anterior: el segmento que llega al tramo va pintado.
 */
export function soloEn(
  valores: Array<number | null>,
  marcas: EstadoMinuto[],
  estado: EstadoMinuto,
): Array<number | null> {
  return valores.map((v, i) =>
    marcas[i] === estado || marcas[i + 1] === estado ? v : null,
  );
}

/** NO punteada y tenue, NO₂ intermedia, NOₓ la más fuerte (es la suma). */
const ESTILO_LINEA = [
  { stroke: "rgb(255 255 255 / 0.45)", dash: "4 3" },
  { stroke: "rgb(255 255 255 / 0.65)", dash: undefined },
  { stroke: "rgb(255 255 255 / 0.95)", dash: undefined },
];

const ANCHO = 600;
const ALTO = 100;

function Muestra({ i }: { i: number }) {
  return (
    <svg width="12" height="6" aria-hidden="true" className="shrink-0">
      <line
        x1="0"
        x2="12"
        y1="3"
        y2="3"
        stroke={ESTILO_LINEA[i].stroke}
        strokeWidth="2"
        strokeDasharray={ESTILO_LINEA[i].dash}
      />
    </svg>
  );
}

/** «−60 min · −30 · ahora», o «−24 h · −12 · ahora» para el BAM. */
function Eje({ horaria, className }: { horaria: boolean; className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        "flex justify-between leading-none text-white/70",
        TEXTO.detChico,
        className,
      )}
    >
      <span>{horaria ? "−24 h" : "−60 min"}</span>
      <span>{horaria ? "−12 h" : "−30"}</span>
      <span>ahora</span>
    </div>
  );
}

function Grafico({
  serie,
  decimales,
  unidad,
}: {
  serie: SerieFila;
  decimales: number;
  unidad: string;
}) {
  const { lineas, marcas, horaria } = serie;
  const todos = lineas.flat().filter((v): v is number => v != null);
  const hay = todos.length > 0;
  const escala = hay
    ? { min: Math.min(...todos), max: Math.max(...todos) }
    : undefined;
  const varias = lineas.length > 1;
  const tramo =
    lineas.length === 1 ? trazo(lineas[0], ANCHO, ALTO, escala) : null;
  const periodo = horaria ? "Últimas 24 horas" : "Últimos 60 minutos";
  const resumen = escala
    ? `${periodo}: máximo ${formatoValor(escala.max, decimales)}, mínimo ${formatoValor(escala.min, decimales)} ${unidad}.`
    : `${periodo}: sin lecturas.`;
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-1.5">
      <div className="flex min-h-0 flex-1 gap-2">
        <div
          className="relative min-h-0 flex-1"
          role="img"
          aria-label={resumen}
        >
          <svg
            viewBox={`0 0 ${ANCHO} ${ALTO}`}
            preserveAspectRatio="none"
            className="absolute inset-0 size-full"
            aria-hidden="true"
          >
            {[0.25, 0.5, 0.75].map((f) => (
              <line
                key={`h${f}`}
                x1={0}
                x2={ANCHO}
                y1={ALTO * f}
                y2={ALTO * f}
                stroke="rgb(255 255 255 / 0.07)"
                vectorEffect="non-scaling-stroke"
              />
            ))}
            {[0.25, 0.5, 0.75].map((f) => (
              <line
                key={`v${f}`}
                y1={0}
                y2={ALTO}
                x1={ANCHO * f}
                x2={ANCHO * f}
                stroke="rgb(255 255 255 / 0.05)"
                vectorEffect="non-scaling-stroke"
              />
            ))}
            {tramo && <path d={tramo.area} fill="rgb(255 255 255 / 0.06)" />}
            {lineas.map((s, i) => {
              const e = varias ? ESTILO_LINEA[i] : ESTILO_LINEA[2];
              return (
                <path
                  // biome-ignore lint/suspicious/noArrayIndexKey: las líneas son fijas por measurement
                  key={i}
                  d={trazo(s, ANCHO, ALTO, escala).linea}
                  fill="none"
                  stroke={e.stroke}
                  strokeDasharray={e.dash}
                  strokeWidth={1.75}
                  strokeLinejoin="round"
                  strokeLinecap="round"
                  vectorEffect="non-scaling-stroke"
                />
              );
            })}
            {/* Lo anormal en su color, encima: calibración y alarma. */}
            {lineas.flatMap((s, i) =>
              (["calibracion", "alarma"] as const).map((estado) => (
                <path
                  // biome-ignore lint/suspicious/noArrayIndexKey: las líneas son fijas por measurement
                  key={`${i}-${estado}`}
                  d={
                    trazo(soloEn(s, marcas, estado), ANCHO, ALTO, escala).linea
                  }
                  fill="none"
                  stroke={estado === "alarma" ? ALARMA : CALIBRACION}
                  strokeWidth={2.25}
                  strokeLinejoin="round"
                  strokeLinecap="round"
                  vectorEffect="non-scaling-stroke"
                />
              )),
            )}
          </svg>
        </div>
        <div
          aria-hidden="true"
          className={cn(
            "flex w-[4.7em] shrink-0 flex-col justify-between text-right leading-none tabular-nums text-white/70",
            TEXTO.detChico,
          )}
        >
          {escala && <span>máx {formatoValor(escala.max, decimales)}</span>}
          {/* El BAM va en otra escala de tiempo que el resto: se dice. */}
          {horaria && <span className="text-white">24 h</span>}
          {escala && <span>mín {formatoValor(escala.min, decimales)}</span>}
        </div>
      </div>
      <div
        aria-hidden="true"
        className="mr-[60px] flex h-[6px] items-end"
        style={{ gap: horaria ? 3 : 2 }}
      >
        {marcas.map((m, i) => (
          <span
            // biome-ignore lint/suspicious/noArrayIndexKey: una marca por minuto, en orden
            key={i}
            className={cn(
              "h-full flex-1 rounded-[1px]",
              m === "ok" && "bg-white/20",
              m === "nada" && "border border-white/20",
            )}
            style={
              m === "calibracion"
                ? {
                    background: `repeating-linear-gradient(45deg, ${CALIBRACION} 0 2px, transparent 2px 4px)`,
                  }
                : m === "alarma"
                  ? { background: ALARMA }
                  : undefined
            }
          />
        ))}
      </div>
      {/* En el teléfono cada fila lleva su eje; desde lg va uno solo al pie. */}
      <Eje horaria={horaria} className="mr-[60px] lg:hidden" />
    </div>
  );
}

function Valor({
  t,
  valor,
  decimales,
  alta,
}: {
  t: TarjetaAnalizador;
  valor: number | null;
  decimales: number;
  alta: boolean;
}) {
  const acento = acentoDe(t);
  const sinDatos = t.estado === "sindatos";
  return (
    <span
      className={cn(
        "font-semibold leading-none tabular-nums",
        TEXTO.detValor,
        alta && DET_FILA_ALTA.valor,
        sinDatos ? "text-white/35" : !acento && "text-white",
      )}
      style={!sinDatos && acento ? { color: acento } : undefined}
    >
      {formatoValor(valor, decimales)}
    </span>
  );
}

const ANCHO_IZQUIERDA =
  "lg:w-[clamp(var(--det-izquierda-min),29%,var(--det-izquierda-max))]";
const RELLENO = "px-4";

function Fila({
  t,
  serie,
  status,
  ultima,
  ahora,
  alta,
}: {
  t: TarjetaAnalizador;
  serie: SerieFila;
  status: string | null | undefined;
  ultima: string | Date | null | undefined;
  ahora: Date;
  /** La fila mide `DET_FILA_ALTA.minimo` o más: valor a 28 y columna ancha. */
  alta: boolean;
}) {
  const sinDatos = t.estado === "sindatos";
  const acento = acentoDe(t);
  const varios = t.lecturas.length > 1;
  const ultimaLectura = t.lecturas[t.lecturas.length - 1];
  return (
    <article
      aria-label={NOMBRE[t.measurement]}
      className={cn(
        SUPERFICIE,
        RELLENO,
        "min-h-0 flex-col gap-2 py-2.5 lg:flex-row lg:items-stretch lg:gap-4 lg:py-2",
      )}
      style={sombraConAcento(sinDatos ? undefined : acento)}
    >
      {/* Arriba el código con el nombre y, contra la curva, el estado (sin el
          rótulo «Estado:», que queda para el lector de pantalla); abajo el
          valor. Abajo, el estado no entraba al lado de NO, NO₂ y NOₓ en una
          notebook y bajaba a otra línea. Los dos juntos y centrados en la
          fila: con `justify-between`, en una fila alta (105 px en 1440×900)
          el valor quedaba pegado al piso, lejos de su código. */}
      <div
        className={cn(
          "flex shrink-0 flex-col justify-center gap-1",
          alta ? DET_FILA_ALTA.izquierda : ANCHO_IZQUIERDA,
        )}
      >
        <div className="flex min-w-0 items-baseline gap-2 leading-tight">
          <h3 className={cn("font-semibold text-white", TEXTO.detCodigo)}>
            <ConSubindices texto={ultimaLectura.parametro} />
          </h3>
          <span className={cn("truncate text-white/70", TEXTO.detTexto)}>
            {NOMBRE[t.measurement]}
          </span>
          <span
            className={cn(
              "ml-auto shrink-0 whitespace-nowrap font-semibold text-white/70",
              TEXTO.detTexto,
            )}
          >
            {sinDatos ? (
              sinLectura(ultima, ahora)
            ) : (
              <>
                <span className="sr-only">Estado: </span>
                <span
                  className={acento ? undefined : "text-white/80"}
                  style={acento ? { color: acento } : undefined}
                >
                  {textoEstado(status)}
                </span>
              </>
            )}
          </span>
        </div>
        <div className="flex flex-wrap items-baseline gap-x-2.5">
          {t.lecturas.map((l, i) => (
            <span key={l.parametro} className="flex items-baseline gap-1">
              {varios && (
                // La muestra de la línea dice cuál es cuál en la curva.
                <span
                  className={cn(
                    "flex items-center gap-1 self-center font-semibold text-white/70",
                    TEXTO.detChico,
                  )}
                >
                  <Muestra i={i} />
                  <span>
                    <ConSubindices texto={l.parametro} />
                  </span>
                </span>
              )}
              <Valor
                t={t}
                valor={l.valor}
                decimales={l.decimales}
                alta={alta}
              />
              {i === t.lecturas.length - 1 && (
                <span className={cn("text-white/70", TEXTO.detTexto)}>
                  {l.unidad}
                </span>
              )}
            </span>
          ))}
        </div>
      </div>
      <div className="flex h-32 min-w-0 flex-1 flex-col lg:h-auto">
        <Grafico
          serie={serie}
          decimales={ultimaLectura.decimales}
          unidad={ultimaLectura.unidad}
        />
      </div>
    </article>
  );
}

/**
 * Si las filas son altas (`DET_FILA_ALTA`): mide la primera fila y el ancho
 * de la lista cada vez que cambia su tamaño. El alto de una fila lo da la grilla (las
 * filas se reparten el alto de la sección), no su contenido, así que el
 * cambio de letra no lo vuelve a mover. En el teléfono también mide, pero las
 * clases que activa son de `lg:`.
 */
function useFilasAltas() {
  const ref = useRef<HTMLDivElement>(null);
  const [alta, setAlta] = useState(false);
  useEffect(() => {
    const lista = ref.current;
    if (!lista || typeof ResizeObserver === "undefined") return;
    const medir = () => {
      const fila = lista.firstElementChild;
      setAlta(
        fila != null &&
          fila.getBoundingClientRect().height >= DET_FILA_ALTA.minimo &&
          lista.getBoundingClientRect().width >= DET_FILA_ALTA.anchoMinimo,
      );
    };
    const observador = new ResizeObserver(medir);
    observador.observe(lista);
    medir();
    return () => observador.disconnect();
  }, []);
  return [ref, alta] as const;
}

/** Los analizadores de la vista Detallada, uno por fila. */
export function ContaminantesDetallada({
  tarjetas,
  data,
  historia,
  ahora,
}: {
  tarjetas: TarjetaAnalizador[];
  data: FullLocationData;
  historia: Historia | null;
  ahora: Date;
}) {
  const series = tarjetas.map((t) => serieDeFila(t, historia));
  const todasHorarias = series.every((s) => s.horaria);
  const [filas, alta] = useFilasAltas();
  return (
    <>
      <div
        ref={filas}
        className="flex flex-col gap-1.5 lg:grid lg:min-h-0 lg:flex-1 lg:overflow-y-auto"
        style={{
          // Cada fila al menos `--det-fila-min` (código, valor y una curva
          // legible; `escala.ts`): si no entran, scrollean dentro de la
          // sección y la meteorológica no se corta.
          gridTemplateRows: `repeat(${tarjetas.length},minmax(var(--det-fila-min),1fr))`,
        }}
      >
        {tarjetas.map((t, i) => (
          <Fila
            key={t.measurement}
            t={t}
            serie={series[i]}
            status={data[CAMPO_STATUS[t.measurement]] as string | null}
            ultima={data.timestamps[t.measurement]}
            ahora={ahora}
            alta={alta}
          />
        ))}
      </div>
      {/* El eje de tiempo, una vez, alineado con las curvas (+1 px del borde). */}
      <div className="hidden shrink-0 gap-4 px-[17px] lg:flex">
        <div
          className={cn(
            "shrink-0",
            alta ? DET_FILA_ALTA.izquierda : ANCHO_IZQUIERDA,
          )}
        />
        <Eje
          horaria={todasHorarias}
          className="mr-[60px] flex-1 text-muted-foreground"
        />
      </div>
    </>
  );
}
