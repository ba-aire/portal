"use client";

import { type PointerEvent, useState } from "react";
import { ConSubindices, partesFormula } from "@/components/con-subindices";
import useTamano from "@/hooks/useTamano";
import type { Historia } from "@/lib/location/historia";
import { cn } from "@/lib/utils";
import {
  camino,
  esHoraria,
  marcasDeTiempo,
  marcasDeValor,
  PERIODOS,
  type Periodo,
  rachas,
  resumen,
  serieDe,
  textoMarca,
  topeRedondo,
  tramos,
} from "./curvas";
import { TEXTO } from "./escala";
import { desdeCuando, TONO, textoEstado } from "./estado";
import { diaMes, formatoValor, horaMinuto } from "./formato";
import {
  esAnormal,
  type LecturaDeEquipo,
  NOMBRE_LECTURA,
  ValorLectura,
} from "./lecturas";
import { Segmentos } from "./seccion";

/**
 * El trazo de cada línea cuando hay tres: el color ya dice el estado del equipo,
 * así que NO, NO₂ y NOₓ se distinguen por cómo está dibujada la línea.
 */
const TRAZO: Record<string, string | undefined> = {
  no: "0.1 5",
  no2: "9 5",
};

/** Una muestra de la línea, para el recuadro que sigue al mouse. */
function Muestra({ codigo }: { codigo: string }) {
  return (
    <svg width="26" height="8" aria-hidden="true" className="inline-block">
      <path
        d="M2 4H24"
        stroke="#fff"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeDasharray={TRAZO[codigo]}
      />
    </svg>
  );
}

/** Una fórmula dentro del SVG, donde no hay <sub>. */
function FormulaSvg({ texto }: { texto: string }) {
  return partesFormula(texto).map((p) => (
    <tspan
      key={p.texto}
      dy={p.sub ? 3 : 0}
      fontSize={p.sub ? "75%" : undefined}
    >
      {p.texto}
    </tspan>
  ));
}

/** Separa etiquetas que se pisan: `paso` px entre una y otra, hasta `piso`. */
export function separar(ys: number[], paso: number, piso: number): number[] {
  const orden = ys.map((y, i) => ({ y, i })).sort((a, b) => a.y - b.y);
  for (let k = 1; k < orden.length; k++)
    orden[k].y = Math.max(orden[k].y, orden[k - 1].y + paso);
  for (let k = orden.length - 1; k >= 0; k--)
    orden[k].y = Math.min(
      orden[k].y,
      k === orden.length - 1 ? piso : orden[k + 1].y - paso,
    );
  const r: number[] = [];
  for (const o of orden) r[o.i] = o.y;
  return r;
}

/** Márgenes del dibujo, en px: lugar para los números, la unidad y las horas. */
const IZQUIERDA = 44;
const ARRIBA = 26;
const ABAJO = 26;

/**
 * El gráfico de la vista Lecturas: la lectura elegida, con su eje, en la última
 * hora, el último día o la última semana. El equipo de NOₓ muestra las tres
 * juntas, porque se miran juntas.
 */
export function Grafico({
  t,
  l,
  historia,
  conValor,
}: LecturaDeEquipo & {
  historia: Historia | null;
  /** Es la única lectura: su nombre y su valor van en el encabezado. */
  conValor: boolean;
}) {
  const [pedido, setPedido] = useState<Periodo>("h1");
  const [foco, setFoco] = useState<number | null>(null);
  const [ref, { ancho, alto }] = useTamano<HTMLDivElement>();

  const horaria = esHoraria(t);
  const periodo = horaria && pedido === "h1" ? "h24" : pedido;
  const largo = PERIODOS.find((p) => p.valor === periodo)?.largo;
  const serie = serieDe(t, historia, periodo);
  const varias = t.lecturas.length > 1;
  const n = serie.tiempos.length;
  const propios = serie.valores[l.codigo] ?? [];
  const hay = Object.values(serie.valores)
    .flat()
    .filter((v): v is number => v != null);
  const r = resumen(propios, serie.estados);
  const desde =
    periodo === "h1"
      ? desdeCuando(historia?.minutos[t.measurement], t.estado)
      : null;

  const derecha = varias ? 44 : 14;
  const base = alto - ABAJO;
  const max = topeRedondo(Math.max(0, ...hay));
  const x = (i: number) =>
    IZQUIERDA + (i * (ancho - IZQUIERDA - derecha)) / Math.max(1, n - 1);
  // Un cero de calibración puede dar -0,3: se dibuja sobre el eje, no debajo.
  const y = (v: number) => base - (Math.max(0, v) / max) * (base - ARRIBA);
  const medio = n > 1 ? (x(1) - x(0)) / 2 : 0;
  const acotar = (px: number) =>
    Math.min(ancho - derecha, Math.max(IZQUIERDA, px));

  // La elegida al final, para que quede encima.
  const lineas = [...t.lecturas].sort(
    (a, b) => Number(a.codigo === l.codigo) - Number(b.codigo === l.codigo),
  );
  const ultimos = lineas.map((li) => {
    const v = serie.valores[li.codigo] ?? [];
    const i = v.findLastIndex((q) => q != null);
    return i === -1 ? null : { i, v: v[i] as number };
  });
  const rotulos = separar(
    ultimos.map((u) => (u ? y(u.v) : base)),
    16,
    base,
  );

  const mover = (e: PointerEvent<HTMLDivElement>) => {
    const caja = e.currentTarget.getBoundingClientRect();
    const i = Math.round(
      ((e.clientX - caja.left - IZQUIERDA) / (ancho - IZQUIERDA - derecha)) *
        (n - 1),
    );
    setFoco(Math.min(n - 1, Math.max(0, i)));
  };
  const f = foco != null && foco < n ? foco : null;
  const vFoco = f == null ? null : (propios[f] ?? null);
  const dibuja = ancho > 0 && alto > 0 && hay.length > 0;

  return (
    <div className="flex h-[320px] flex-col gap-1.5 rounded-[10px] border border-linea bg-white px-3.5 pt-3 pb-2 ancha:h-auto ancha:min-h-0 ancha:flex-1 tv:px-4 tv:pt-4">
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-1.5">
        <div className="min-w-0">
          <h3 className={cn("font-bold text-primary", TEXTO.seccion)}>
            {varias ? (
              <>
                Óxidos de nitrógeno (<ConSubindices texto="NO, NO₂ y NOₓ" />)
              </>
            ) : (
              <>
                {NOMBRE_LECTURA[l.codigo]} (
                <ConSubindices texto={l.parametro} />)
              </>
            )}
          </h3>
          {conValor && <ValorLectura t={t} l={l} />}
        </div>
        <div className="flex flex-wrap items-center gap-x-3.5 gap-y-1.5">
          {r && (
            <span
              className={cn("tabular-nums text-tenue", TEXTO.chico)}
              title={
                r.parcial ? "Calculado solo con lo medido en OK" : undefined
              }
            >
              {varias && (
                <b className="text-primary">
                  <ConSubindices texto={l.parametro} />{" "}
                </b>
              )}
              mín{" "}
              <b className="text-primary">{formatoValor(r.min, l.decimales)}</b>{" "}
              · prom{" "}
              <b className="text-primary">
                {formatoValor(r.prom, l.decimales)}
              </b>{" "}
              · máx{" "}
              <b className="text-primary">{formatoValor(r.max, l.decimales)}</b>{" "}
              {l.unidad}
              {r.parcial && " · solo en OK"}
            </span>
          )}
          <Segmentos
            rotulo="Período"
            valor={periodo}
            onValor={setPedido}
            opciones={PERIODOS.map((p) => ({
              ...p,
              falta:
                horaria && p.valor === "h1"
                  ? "El BAM da un valor por hora"
                  : undefined,
            }))}
          />
        </div>
      </div>

      <div
        ref={ref}
        className="relative min-h-0 flex-1 touch-pan-y"
        onPointerMove={dibuja ? mover : undefined}
        onPointerDown={dibuja ? mover : undefined}
        onPointerLeave={() => setFoco(null)}
      >
        {!dibuja && (
          <p
            className={cn(
              "absolute inset-0 grid place-items-center text-tenue",
              TEXTO.dato,
            )}
          >
            {historia ? `Sin datos en ${largo}.` : "Cargando la curva…"}
          </p>
        )}
        {dibuja && (
          <svg
            width={ancho}
            height={alto}
            role="img"
            aria-label={`${varias ? "NO, NO₂ y NOₓ" : NOMBRE_LECTURA[l.codigo]}: curva de ${largo}`}
            className={cn(
              "absolute inset-0 overflow-visible fill-tenue tabular-nums",
              TEXTO.eje,
            )}
          >
            {/* Lo que no fue aire medido, sombreado. */}
            {rachas(serie.estados).map((q) => (
              <rect
                key={q.desde}
                x={acotar(x(q.desde) - medio)}
                y={ARRIBA}
                width={acotar(x(q.hasta) + medio) - acotar(x(q.desde) - medio)}
                height={base - ARRIBA}
                fill={TONO[q.estado].fondo}
              />
            ))}
            {marcasDeValor(max, base - ARRIBA).map((v, i) => (
              <g key={v}>
                <line
                  x1={IZQUIERDA}
                  x2={ancho - derecha}
                  y1={y(v)}
                  y2={y(v)}
                  stroke={i === 0 ? "#9fb2bd" : "#e3eaee"}
                />
                <text x={IZQUIERDA - 8} y={y(v) + 4} textAnchor="end">
                  {textoMarca(v)}
                </text>
              </g>
            ))}
            <text x={IZQUIERDA - 8} y={ARRIBA - 12} textAnchor="end">
              {l.unidad}
            </text>
            {marcasDeTiempo(serie.tiempos, periodo, ancho < 480).map((i) =>
              x(i) < IZQUIERDA + 14 || x(i) > ancho - derecha - 14 ? null : (
                <text key={i} x={x(i)} y={alto - 4} textAnchor="middle">
                  {periodo === "d7"
                    ? diaMes(serie.tiempos[i])
                    : horaMinuto(serie.tiempos[i])}
                </text>
              ),
            )}
            {desde && esAnormal(t.estado) && (
              <text
                x={ancho - derecha}
                y={ARRIBA - 12}
                textAnchor="end"
                fontWeight={700}
                fill={TONO[t.estado].texto}
              >
                {textoEstado(t.status)} desde{desde.antes && " antes de"} las{" "}
                {horaMinuto(desde.t)}
              </text>
            )}
            {lineas.map((li) => {
              const v = serie.valores[li.codigo] ?? [];
              const elegida = li.codigo === l.codigo;
              return tramos(v, serie.estados).map((q) => {
                const puntos = Array.from(
                  { length: q.hasta - q.desde + 1 },
                  (_, k): [number, number] => [
                    x(q.desde + k),
                    y(v[q.desde + k] ?? 0),
                  ],
                );
                const d = camino(puntos);
                return (
                  <g key={`${li.codigo}-${q.desde}-${q.estado}`} fill="none">
                    {elegida && q.estado === "ok" && puntos.length > 1 && (
                      <path
                        d={`${d}L${puntos[puntos.length - 1][0]} ${base}L${puntos[0][0]} ${base}Z`}
                        fill={TONO.ok.linea}
                        fillOpacity={0.08}
                      />
                    )}
                    <path
                      d={d}
                      stroke={TONO[q.estado].linea}
                      strokeWidth={varias && elegida ? 3 : 2}
                      strokeLinejoin="round"
                      strokeLinecap="round"
                      strokeDasharray={varias ? TRAZO[li.codigo] : undefined}
                    />
                  </g>
                );
              });
            })}
            {lineas.map((li, k) => {
              const u = ultimos[k];
              if (!u) return null;
              const e = serie.estados[u.i];
              const color = TONO[e === "nada" ? "ok" : e].texto;
              const elegida = li.codigo === l.codigo;
              return (
                <g key={li.codigo}>
                  <circle
                    cx={x(u.i)}
                    cy={y(u.v)}
                    r={elegida ? 4.5 : 3.5}
                    fill={color}
                    stroke="#fff"
                    strokeWidth={1.5}
                  />
                  {varias && (
                    <text
                      x={ancho - derecha + 9}
                      y={rotulos[k] + 4}
                      fill={color}
                      fontWeight={elegida ? 800 : 600}
                      className={TEXTO.chico}
                    >
                      <FormulaSvg texto={li.parametro} />
                    </text>
                  )}
                </g>
              );
            })}
            {f != null && (
              <g className="stroke-primary">
                <line
                  x1={x(f)}
                  x2={x(f)}
                  y1={ARRIBA}
                  y2={base}
                  strokeDasharray="3 3"
                />
                {vFoco != null && (
                  <circle
                    cx={x(f)}
                    cy={y(vFoco)}
                    r={4.5}
                    strokeWidth={2}
                    className="fill-primary stroke-white"
                  />
                )}
              </g>
            )}
          </svg>
        )}
        {dibuja && f != null && (
          <div
            className={cn(
              "pointer-events-none absolute z-10 min-w-32 rounded-md bg-primary px-2.5 py-1.5 tabular-nums leading-snug text-white",
              TEXTO.chico,
            )}
            // Del lado donde hay lugar, a 14 px de la línea.
            style={{
              top: ARRIBA + 4,
              ...(x(f) > ancho / 2
                ? { right: ancho - x(f) + 14 }
                : { left: x(f) + 14 }),
            }}
          >
            <div className="mb-0.5 text-white/80">
              {periodo === "d7" && `${diaMes(serie.tiempos[f])} `}
              {horaMinuto(serie.tiempos[f])}
              {esAnormal(estadoDe(serie.estados[f])) &&
                ` · ${serie.estados[f] === "alarma" ? "en alarma" : "calibración o mantenimiento"}`}
            </div>
            {t.lecturas.map((li) => (
              <div
                key={li.codigo}
                className={cn(
                  "flex justify-between gap-4 whitespace-nowrap",
                  varias &&
                    (li.codigo === l.codigo ? "font-bold" : "opacity-90"),
                )}
              >
                <span className="flex items-center gap-1.5">
                  {varias && <Muestra codigo={li.codigo} />}
                  <span>
                    <ConSubindices texto={li.parametro} />
                  </span>
                </span>
                <span>
                  {formatoValor(serie.valores[li.codigo]?.[f], li.decimales)}
                  {serie.valores[li.codigo]?.[f] != null && ` ${li.unidad}`}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

const estadoDe = (e: "ok" | "alarma" | "calibracion" | "nada") =>
  e === "nada" ? "sindatos" : e;
