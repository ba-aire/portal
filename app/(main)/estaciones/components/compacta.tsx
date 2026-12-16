"use client";

import { ArrowUp, Gauge, SunDim } from "lucide-react";
import type { CSSProperties, ReactNode } from "react";
import { ConSubindices } from "@/components/con-subindices";
import {
  type MeasurementAnalizador,
  type TarjetaAnalizador,
  tarjetasDeEstacion,
} from "@/lib/location/frentes";
import type { InstrumentoVigente } from "@/lib/location/instrumentos";
import type { FullLocationData } from "@/lib/location/models";
import { cn } from "@/lib/utils";
import { formatoValor } from "./graficos";
import { meteorologica } from "./items";

/*
 * La vista Compacta (BAIRE-164, diseño elegido sobre maquetas el 2026-12-16):
 * una tarjeta por analizador y la meteorológica en una tira, todo en una
 * pantalla. Las tarjetas son las de siempre (el navy con su degradé); el color
 * es solo para lo anormal (ISA-101: lo normal no llama la atención), y un
 * equipo instalado que no transmite queda atenuado con el tiempo sin lectura,
 * en vez de desaparecer.
 */

/** La escala de la letra sigue al tamaño de la pantalla, no al de la tarjeta. */
export const ESCALA_COMPACTA = {
  "--fs-valor": "clamp(34px, 2vw + 1.8vh, 76px)",
  "--fs-codigo": "clamp(20px, 1vw + 1.1vh, 34px)",
  "--fs-nombre": "clamp(12px, 0.4vw + 0.5vh, 17px)",
  "--fs-rotulo": "clamp(14px, 0.5vw + 0.6vh, 20px)",
  "--fs-estado": "clamp(13px, 0.45vw + 0.55vh, 18px)",
  "--fs-valor-meteo": "clamp(18px, 0.9vw + 0.9vh, 32px)",
  "--fs-rotulo-tira": "clamp(11px, 0.4vw + 0.35vh, 14px)",
} as CSSProperties;

export const ALARMA = "#ef476f";
export const CALIBRACION = "#f2c14e";

export const NOMBRE: Record<MeasurementAnalizador, string> = {
  co: "Monóxido de carbono",
  nox: "Óxidos de nitrógeno",
  o3: "Ozono",
  so2: "Dióxido de azufre",
  pm10: "Material particulado",
  pm25: "Material particulado 2.5",
};

/** El texto del estado, como lo decía la página (status crudo de bronze). */
export function textoEstado(status: string | null | undefined): string {
  switch (status) {
    case "k":
    case "v":
      return "OK";
    case "a":
      return "Alarma equipo";
    case "c":
      return "Error de conexión";
    case "z":
      return "Zero cal";
    case "s":
      return "Span cal";
    case "m":
      return "Mantenimiento";
    default:
      return status ? status.toUpperCase() : "";
  }
}

export const CAMPO_STATUS: Record<
  MeasurementAnalizador,
  keyof FullLocationData
> = {
  co: "co_mean_status",
  nox: "nox_mean_status",
  o3: "o3_mean_status",
  so2: "so2_mean_status",
  pm10: "pm10_mean_status",
  pm25: "pm25_mean_status",
};

/** «hace 12 min»; el repositorio no mira más atrás de 15 minutos. */
export function sinLectura(
  ts: string | Date | null | undefined,
  ahora: Date,
): string {
  if (!ts) return "Sin lectura en los últimos 15 min";
  const min = Math.max(
    1,
    Math.floor((ahora.getTime() - new Date(ts).getTime()) / 60_000),
  );
  return `Sin lectura hace ${min} min`;
}

export function acentoDe(t: TarjetaAnalizador): string | undefined {
  if (t.estado === "alarma") return ALARMA;
  if (t.estado === "calibracion") return CALIBRACION;
  return undefined;
}

/** La tarjeta de siempre: el navy con su degradé y la sombra de la cabina. */
export const SUPERFICIE =
  "relative flex overflow-hidden rounded-xl border border-white/10 bg-gradient-to-br from-primary to-primary/90 shadow-[0_1px_3px_0_rgb(0_0_0/0.3),0_1px_2px_-1px_rgb(0_0_0/0.3)]";

/** En calibración o alarma, una línea de 3 px de ese color arriba. */
export function sombraConAcento(acento: string | undefined): CSSProperties {
  return acento
    ? {
        boxShadow: `inset 0 3px 0 ${acento}, 0 1px 3px 0 rgb(0 0 0/0.3), 0 1px 2px -1px rgb(0 0 0/0.3)`,
      }
    : {};
}

/** Las tarjetas de la estación, con NOₓ primero. */
export function tarjetasOrdenadas(
  instrumentos: InstrumentoVigente[],
  data: FullLocationData,
): TarjetaAnalizador[] {
  return tarjetasDeEstacion(instrumentos, data).sort(
    (a, b) => Number(b.measurement === "nox") - Number(a.measurement === "nox"),
  );
}

/** Sin analizadores: ni lecturas ni equipos instalados. */
export function SinAnalizadores() {
  return (
    <p className="rounded-lg border border-dashed border-primary/30 bg-white px-4 py-6 text-sm text-primary">
      No llegan lecturas de los analizadores de esta estación, y no tiene
      ninguno registrado en el inventario.
    </p>
  );
}

/**
 * Cómo se reparten las tarjetas, en una grilla de 60 columnas (se divide en 1,
 * 2, 3, 4 y 5) y una o dos filas. Cada estación tiene sus equipos y la grilla
 * no deja huecos ni una tarjeta sola a lo ancho de una fila:
 *  - con NOₓ y tres o más equipos más (la estación completa): NOₓ en tres
 *    cuartos de la primera fila y el siguiente en el cuarto que queda; el
 *    resto, por igual en la segunda;
 *  - con NOₓ y uno o dos más: una fila, NOₓ en la mitad o en tres cuartos;
 *  - sin NOₓ: hasta tres en una fila; más, en dos.
 */
export function disposicion(measurements: string[]): {
  filas: number;
  spans: number[];
} {
  const n = measurements.length;
  const filaPareja = (k: number) => Array(k).fill(60 / k) as number[];
  if (measurements[0] === "nox" && n > 1) {
    if (n === 2) return { filas: 1, spans: [45, 15] };
    if (n === 3) return { filas: 1, spans: [30, 15, 15] };
    return { filas: 2, spans: [45, 15, ...filaPareja(n - 2)] };
  }
  if (n <= 3) return { filas: 1, spans: filaPareja(Math.max(n, 1)) };
  const arriba = Math.ceil(n / 2);
  return {
    filas: 2,
    spans: [...filaPareja(arriba), ...filaPareja(n - arriba)],
  };
}

function Valor({
  valor,
  color,
  atenuado,
}: {
  valor: string;
  color?: string;
  atenuado: boolean;
}) {
  return (
    <div
      className={cn(
        "text-[length:var(--fs-valor)] font-semibold leading-none tracking-[-0.01em] tabular-nums",
        atenuado ? "text-white/35" : !color && "text-white",
      )}
      style={!atenuado && color ? { color } : undefined}
    >
      {valor}
    </div>
  );
}

function Tarjeta({
  t,
  status,
  ultima,
  ahora,
  span,
}: {
  t: TarjetaAnalizador;
  status: string | null | undefined;
  ultima: string | Date | null | undefined;
  ahora: Date;
  span: number;
}) {
  const sinDatos = t.estado === "sindatos";
  const acento = acentoDe(t);
  const varios = t.lecturas.length > 1;
  const codigo = varios
    ? t.lecturas[t.lecturas.length - 1].parametro
    : t.lecturas[0].parametro;
  return (
    <article
      aria-label={NOMBRE[t.measurement]}
      className={cn(
        SUPERFICIE,
        "min-h-40 flex-col px-[clamp(14px,1.3vw,24px)] py-[clamp(10px,1.6vh,20px)] lg:col-span-(--span) lg:min-h-0",
        varios && "sm:col-span-2",
      )}
      style={
        {
          "--span": span,
          ...sombraConAcento(sinDatos ? undefined : acento),
        } as CSSProperties
      }
    >
      <header className="flex items-start justify-between gap-2 leading-tight">
        <div className="min-w-0">
          <h3 className="text-[length:var(--fs-codigo)] font-semibold text-white/80">
            <ConSubindices texto={codigo} />
          </h3>
          <p className="truncate text-[length:var(--fs-nombre)] text-white/50">
            {NOMBRE[t.measurement]}
          </p>
        </div>
        <span className="shrink-0 pt-[0.25em] text-[length:var(--fs-estado)] font-medium text-white/50">
          {t.lecturas[0].unidad}
        </span>
      </header>

      {varios ? (
        <div className="grid flex-1 grid-cols-3 items-center py-3">
          {t.lecturas.map((l, i) => (
            <div
              key={l.parametro}
              className={cn(
                "flex flex-col items-center gap-[1vh]",
                i > 0 && "border-l border-white/10",
              )}
            >
              <div className="text-[length:var(--fs-rotulo)] font-semibold text-white/50">
                <ConSubindices texto={l.parametro} />
              </div>
              <Valor
                valor={formatoValor(l.valor, l.decimales)}
                color={acento}
                atenuado={sinDatos}
              />
            </div>
          ))}
        </div>
      ) : (
        <div className="flex flex-1 items-center justify-center py-3">
          <Valor
            valor={formatoValor(t.lecturas[0].valor, t.lecturas[0].decimales)}
            color={acento}
            atenuado={sinDatos}
          />
        </div>
      )}

      <p className="text-[length:var(--fs-estado)] font-semibold text-white/50">
        {sinDatos ? (
          sinLectura(ultima, ahora)
        ) : (
          <>
            Estado:{" "}
            <span
              className={acento ? undefined : "text-white/80"}
              style={acento ? { color: acento } : undefined}
            >
              {textoEstado(status)}
            </span>
          </>
        )}
      </p>
    </article>
  );
}

/** Un rótulo de sección chico, gris y en mayúsculas, sin barra de color. */
export function RotuloSeccion({
  id,
  children,
}: {
  id: string;
  children: ReactNode;
}) {
  return (
    <h2
      id={id}
      className="shrink-0 text-[12px] font-semibold uppercase tracking-[0.08em] text-muted-foreground"
    >
      {children}
    </h2>
  );
}

/** Los analizadores de la vista Compacta. */
export function ContaminantesCompacta({
  data,
  instrumentos,
  ahora,
}: {
  data: FullLocationData;
  instrumentos: InstrumentoVigente[];
  ahora: Date;
}) {
  // Los instalados (aunque no transmitan) y lo que transmite sin estar
  // registrado: el mismo cruce que Detallada y Frentes. NOₓ va primero: es la
  // tarjeta ancha de la primera fila.
  const tarjetas = tarjetasOrdenadas(instrumentos, data);
  if (tarjetas.length === 0) return <SinAnalizadores />;
  const { filas, spans } = disposicion(tarjetas.map((t) => t.measurement));
  return (
    <div
      className={cn(
        "grid min-h-0 flex-1 grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-[repeat(60,minmax(0,1fr))]",
        filas === 2 ? "lg:grid-rows-2" : "lg:grid-rows-1",
      )}
    >
      {tarjetas.map((t, i) => (
        <Tarjeta
          key={t.measurement}
          t={t}
          status={data[CAMPO_STATUS[t.measurement]] as string | null}
          ultima={data.timestamps[t.measurement]}
          ahora={ahora}
          span={spans[i]}
        />
      ))}
    </div>
  );
}

const CORTO: Partial<Record<string, string>> = {
  temp_mean: "Temp.",
  hr_mean: "Humedad",
  dv_mean: "Dir. viento",
  vv_mean: "Vel. viento",
  lluvia_mean: "Lluvia",
  pa_mean: "Presión",
  rs_mean: "Rad. solar",
  uv_mean: "UV",
};

const CARDINAL = ["N", "NE", "E", "SE", "S", "SO", "O", "NO"];

/** De dónde viene el viento, en punto cardinal (0° es el norte). */
export const cardinal = (grados: number) =>
  CARDINAL[Math.round((((grados % 360) + 360) % 360) / 45) % 8];

function DatoMeteo({
  m,
  valor,
}: {
  m: (typeof meteorologica)[number];
  valor: number | null;
}) {
  const Icono =
    m.key === "uv_mean" ? SunDim : m.key === "pa_mean" ? Gauge : m.icon;
  const viento = m.key === "dv_mean" && valor != null;
  return (
    <div className="flex min-w-0 flex-col items-center justify-center gap-[0.6vh] border-primary/10 px-2 py-2 text-center lg:border-l lg:first:border-l-0">
      <div
        className="flex max-w-full items-center gap-1.5 text-[length:var(--fs-rotulo-tira)] font-medium uppercase tracking-wide text-muted-foreground"
        title={m.nombre}
      >
        <Icono className="size-[1.2em] shrink-0" aria-hidden />
        <span className="truncate">{CORTO[m.key] ?? m.nombre}</span>
      </div>
      <div className="flex items-baseline gap-1 text-[length:var(--fs-valor-meteo)] font-semibold leading-none tabular-nums text-foreground">
        {viento && (
          // La flecha apunta hacia donde va el viento: el que viene del este
          // (90°) sopla hacia el oeste.
          <ArrowUp
            className="size-[0.7em] self-center text-primary/70"
            style={{ transform: `rotate(${valor + 180}deg)` }}
            aria-hidden
          />
        )}
        {viento
          ? `${formatoValor(valor, 0)}°`
          : formatoValor(valor, m.decimales)}
        {/* Sin dato, sin unidad: «s/d» y no «s/d °C». */}
        {valor != null && (
          <span className="text-[0.55em] font-medium text-muted-foreground">
            {viento ? cardinal(valor) : m.unidad}
          </span>
        )}
      </div>
    </div>
  );
}

/** La meteorológica en una tira, en el celeste de sus tarjetas de antes. */
export function TiraMeteorologica({
  data,
  className,
}: {
  data: FullLocationData;
  className?: string;
}) {
  return (
    <section
      aria-labelledby="titulo-meteorologica"
      className={cn("flex min-h-0 flex-col gap-2", className)}
    >
      <RotuloSeccion id="titulo-meteorologica">Meteorológica</RotuloSeccion>
      <div className="grid min-h-0 flex-1 grid-cols-2 rounded-xl border border-secondary/70 bg-gradient-to-br from-secondary/10 to-secondary/20 py-2 sm:grid-cols-4 lg:grid-cols-8">
        {meteorologica.map((m) => (
          <DatoMeteo
            key={m.key}
            m={m}
            valor={(data[m.key] as number | null | undefined) ?? null}
          />
        ))}
      </div>
    </section>
  );
}
