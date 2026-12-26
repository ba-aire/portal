"use client";

import { type PointerEvent, useState } from "react";
import { ConSubindices } from "@/components/con-subindices";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import useTamano from "@/hooks/useTamano";
import type { Dias, Limite } from "@/lib/location/dias";
import type { Lectura } from "@/lib/location/frentes";
import { cn } from "@/lib/utils";
import { ejeDeValores, textoMarca } from "./curvas";
import {
  diaDeFecha,
  resumenDe,
  SIN_LIMITE,
  textoPorEncima,
  textoVentana,
  VALOR_DEL_DIA,
} from "./diario";
import { TEXTO } from "./escala";
import { formatoValor } from "./formato";

/** Contra qué límite se miran los 14 días; o sin ninguno, el promedio diario. */
export function SelectLimite({
  limites,
  elegido,
  unidad,
  onElegir,
}: {
  limites: Limite[];
  elegido: Limite | null;
  unidad: string;
  onElegir: (id: string) => void;
}) {
  return (
    <Select value={elegido?.id ?? SIN_LIMITE} onValueChange={onElegir}>
      <SelectTrigger
        aria-label="Límite"
        className={cn(
          "h-8 w-auto max-w-full gap-1.5 border-primary/55 bg-white px-2.5 font-medium text-primary",
          TEXTO.rotulo,
        )}
      >
        <SelectValue>
          {elegido
            ? `${elegido.norma} · ${textoVentana(elegido.ventana)}`
            : "Sin límite"}
        </SelectValue>
      </SelectTrigger>
      <SelectContent align="end">
        {limites.map((x) => (
          <SelectItem key={x.id} value={x.id} className={TEXTO.rotulo}>
            {x.norma} · {textoVentana(x.ventana)} · {textoMarca(x.valor)}{" "}
            {unidad}
          </SelectItem>
        ))}
        <SelectItem value={SIN_LIMITE} className={TEXTO.rotulo}>
          Sin límite: promedio diario
        </SelectItem>
      </SelectContent>
    </Select>
  );
}

const IZQUIERDA = 44;
const DERECHA = 14;
const ARRIBA = 26;
const ABAJO = 26;
/** Desde qué ancho por día entra su valor encima de la barra. */
const LUGAR_DEL_VALOR = 34;
/** Y desde cuál entran todas las fechas sin tocarse. */
const LUGAR_DE_LA_FECHA = 40;

/**
 * Los últimos 14 días cerrados, una barra por día desde CERO (el largo de una barra
 * es su valor), con el límite elegido (BAIRE-164). El valor de cada día es el de la
 * ventana del límite: un límite de 1 h no se compara con un promedio diario.
 *
 * Las barras llevan el celeste de la marca tal cual, con un borde más oscuro: solo, tiene
 * un contraste de 1,5 sobre blanco. Un día por encima del límite va en navy pleno, y
 * además lo dice el texto.
 */
export function Diario({
  l,
  dias,
  limite,
}: {
  l: Lectura;
  dias: Dias | null;
  limite: Limite | null;
}) {
  const [ref, { ancho, alto }] = useTamano<HTMLDivElement>();
  const [foco, setFoco] = useState<number | null>(null);
  const ventana = limite?.ventana ?? "24h";
  const valores = dias?.valores[ventana][l.codigo] ?? [];
  const resumen = resumenDe(valores, limite?.valor ?? null);
  const base = alto - ABAJO;
  const n = dias?.fechas.length ?? 0;
  const paso = (ancho - IZQUIERDA - DERECHA) / Math.max(1, n);
  const barra = Math.min(48, paso * 0.66);
  const x = (i: number) => IZQUIERDA + (i + 0.5) * paso;
  const eje = ejeDeValores(
    [0, ...valores.filter((v) => v != null), limite?.valor ?? 0],
    l.decimales,
    base - ARRIBA,
  );
  const y = (v: number) =>
    base -
    ((Math.max(v, eje.desde) - eje.desde) / (eje.hasta - eje.desde)) *
      (base - ARRIBA);
  const dibuja = ancho > 0 && alto > 0 && resumen.conDato > 0;
  const conValor = paso >= LUGAR_DEL_VALOR;
  const cadaFecha = paso >= LUGAR_DE_LA_FECHA ? 1 : conValor ? 2 : 3;

  const mover = (e: PointerEvent<HTMLDivElement>) => {
    const caja = e.currentTarget.getBoundingClientRect();
    const i = Math.floor((e.clientX - caja.left - IZQUIERDA) / paso);
    setFoco(Math.min(n - 1, Math.max(0, i)));
  };
  const f = foco != null && foco < n ? foco : null;
  const texto = (v: number | null) =>
    v == null
      ? "sin datos suficientes"
      : `${formatoValor(v, l.decimales)} ${l.unidad}`;

  return (
    <>
      <p className={cn("text-tenue", TEXTO.chico)}>
        {VALOR_DEL_DIA[ventana]}, últimos 14 días
        {resumen.maximo && dias && (
          <>
            {" · máximo "}
            {texto(resumen.maximo.valor)} el{" "}
            {diaDeFecha(dias.fechas[resumen.maximo.i])}
          </>
        )}
        {resumen.conDato > 0 && limite && (
          <>
            {" · "}
            <span
              className={cn(resumen.porEncima > 0 && "font-bold text-primary")}
            >
              {textoPorEncima(resumen)}
            </span>
          </>
        )}
      </p>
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
              "absolute inset-0 grid place-items-center text-center text-tenue",
              TEXTO.dato,
            )}
          >
            {dias
              ? "Ningún día con datos validados suficientes."
              : "Cargando los días…"}
          </p>
        )}
        {dibuja && dias && (
          <>
            <svg
              width={ancho}
              height={alto}
              role="img"
              aria-label={`${VALOR_DEL_DIA[ventana]}: ${dias.fechas
                .map((d, i) => `${diaDeFecha(d)}, ${texto(valores[i] ?? null)}`)
                .join("; ")}`}
              className={cn(
                "absolute inset-0 overflow-visible fill-tenue tabular-nums",
                TEXTO.eje,
              )}
            >
              {eje.marcas.map((v, i) => (
                <g key={v}>
                  <line
                    x1={IZQUIERDA}
                    x2={ancho - DERECHA}
                    y1={y(v)}
                    y2={y(v)}
                    stroke={i === 0 ? "#7d929e" : "#e3eaee"}
                  />
                  <text x={IZQUIERDA - 8} y={y(v) + 4} textAnchor="end">
                    {textoMarca(v)}
                  </text>
                </g>
              ))}
              <text x={IZQUIERDA - 8} y={ARRIBA - 12} textAnchor="end">
                {l.unidad}
              </text>
              {dias.fechas.map((d, i) => {
                const v = valores[i] ?? null;
                const pasa = v != null && limite != null && v > limite.valor;
                return (
                  <g key={d}>
                    {v != null && (
                      <rect
                        x={x(i) - barra / 2}
                        width={barra}
                        y={y(v)}
                        height={Math.max(1, base - y(v))}
                        rx={Math.min(3, barra / 4)}
                        strokeWidth={1.25}
                        className={
                          pasa
                            ? "fill-primary"
                            : i === f
                              ? "fill-[#5cc4b7] stroke-[#259da0]"
                              : "fill-secondary stroke-[#259da0]"
                        }
                      />
                    )}
                    {/* Con poco lugar, una fecha cada dos o tres días; la de ayer, siempre. */}
                    {(n - 1 - i) % cadaFecha === 0 && (
                      <text x={x(i)} y={alto - 4} textAnchor="middle">
                        {diaDeFecha(d)}
                      </text>
                    )}
                  </g>
                );
              })}
              {limite && (
                <line
                  x1={IZQUIERDA}
                  x2={ancho - DERECHA}
                  y1={y(limite.valor)}
                  y2={y(limite.valor)}
                  strokeWidth={2}
                  strokeDasharray="7 4"
                  className="stroke-primary"
                />
              )}
              {/* Los textos al final y con borde blanco: se leen sobre la línea. */}
              <g stroke="#fff" strokeWidth={4} paintOrder="stroke">
                {conValor &&
                  dias.fechas.map((d, i) => {
                    const v = valores[i] ?? null;
                    return (
                      <text
                        key={d}
                        x={x(i)}
                        y={(v == null ? base : y(v)) - 5}
                        textAnchor="middle"
                      >
                        {formatoValor(v, l.decimales)}
                      </text>
                    );
                  })}
                {limite && (
                  <text
                    x={ancho - DERECHA}
                    y={y(limite.valor) - 7}
                    textAnchor="end"
                    fontWeight={600}
                    className="fill-primary"
                  >
                    {limite.norma}: {textoMarca(limite.valor)} {l.unidad}
                  </text>
                )}
              </g>
            </svg>
            {f != null && (
              <div
                className={cn(
                  "pointer-events-none absolute z-10 rounded-md bg-primary px-2.5 py-1.5 whitespace-nowrap tabular-nums leading-snug text-white",
                  TEXTO.chico,
                )}
                // Del lado donde hay lugar, para no tapar la barra.
                style={{
                  top: ARRIBA + 4,
                  ...(x(f) > ancho / 2
                    ? { right: ancho - x(f) + barra / 2 + 8 }
                    : { left: x(f) + barra / 2 + 8 }),
                }}
              >
                <div className="text-white/80">
                  {diaDeFecha(dias.fechas[f])}
                </div>
                <div>
                  <ConSubindices texto={l.parametro} />:{" "}
                  {texto(valores[f] ?? null)}
                </div>
                {limite && valores[f] != null && (
                  <div>
                    {formatoValor((100 * (valores[f] ?? 0)) / limite.valor, 0)}{" "}
                    % del límite
                  </div>
                )}
              </div>
            )}
          </>
        )}
      </div>
    </>
  );
}
