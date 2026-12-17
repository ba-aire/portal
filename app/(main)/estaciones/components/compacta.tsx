"use client";

import { ArrowUp, Gauge, SunDim } from "lucide-react";
import type { CSSProperties, ReactNode } from "react";
import { ConSubindices } from "@/components/con-subindices";
import {
  type Lectura,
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
 * una tarjeta por lectura (el analizador de NOₓ da tres: NO, NO₂ y NOₓ) y la
 * meteorológica en una tira, todo en una pantalla. Las tarjetas son las de siempre (el navy con su degradé); el color
 * es solo para lo anormal (ISA-101: lo normal no llama la atención), y un
 * equipo instalado que no transmite queda atenuado con el tiempo sin lectura,
 * en vez de desaparecer.
 */

/** La escala de la letra sigue al tamaño de la pantalla, no al de la tarjeta. */
export const ESCALA_COMPACTA = {
  "--fs-valor": "clamp(34px, 2vw + 1.8vh, 76px)",
  "--fs-codigo": "clamp(20px, 1vw + 1.1vh, 34px)",
  "--fs-nombre": "clamp(12px, 0.4vw + 0.5vh, 17px)",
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

/**
 * La tarjeta de siempre (la de antes de BAIRE-93, que es la identidad de la
 * página): el navy con su degradé, su borde claro y su sombra.
 */
export const SUPERFICIE =
  "relative flex overflow-hidden rounded-xl border border-border/60 bg-white bg-gradient-to-br from-primary to-primary/90 shadow-sm shadow-black/30 backdrop-blur-3xl transition-all duration-300 hover:shadow-md";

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
 * La grilla fija de la Compacta desde md: dos filas de tres columnas, o de
 * cuatro cuando no entran en seis (la estación completa, con NO, NO₂ y NOₓ en
 * tres tarjetas, son ocho: cuatro y cuatro). Las celdas no dependen de cuántas
 * tarjetas haya: una estación con un solo contaminante muestra una tarjeta del
 * mismo tamaño, arriba a la izquierda, y el resto queda vacío (decidido el
 * 2026-12-16: antes las tarjetas se estiraban para llenar la sección, y una
 * sola ocupaba toda la pantalla).
 */
export function grillaCompacta(n: number): { columnas: number; filas: number } {
  const columnas = n <= 6 ? 3 : 4;
  return { columnas, filas: Math.max(2, Math.ceil(n / columnas)) };
}

/** El nombre de cada lectura: el NOₓ da tres, cada una con el suyo. */
const NOMBRE_LECTURA: Record<string, string> = {
  NO: "Monóxido de nitrógeno",
  "NO₂": "Dióxido de nitrógeno",
  NOₓ: "Óxidos de nitrógeno",
};

/** Una tarjeta de la Compacta: una lectura de un analizador. */
export interface TarjetaLectura {
  clave: string;
  t: TarjetaAnalizador;
  lectura: Lectura;
  nombre: string;
}

/**
 * Una tarjeta por lectura: el analizador de NOₓ da tres (NO, NO₂ y NOₓ), con
 * el mismo estado, porque es un solo equipo.
 */
export function tarjetasPorLectura(
  tarjetas: TarjetaAnalizador[],
): TarjetaLectura[] {
  return tarjetas.flatMap((t) =>
    t.lecturas.map((lectura) => ({
      clave: `${t.measurement}-${lectura.parametro}`,
      t,
      lectura,
      nombre:
        t.lecturas.length > 1
          ? (NOMBRE_LECTURA[lectura.parametro] ?? NOMBRE[t.measurement])
          : NOMBRE[t.measurement],
    })),
  );
}

/**
 * El color del valor y del estado en la Compacta, el de las tarjetas de antes
 * (`--color-status-*` de globals.css): verde si está OK, amarillo en
 * calibración o mantenimiento, rojo en alarma o sin conexión.
 */
export function colorEstado(status: string | null | undefined): string {
  switch (status) {
    case "k":
    case "v":
      return "var(--color-status-k)";
    case "a":
    case "c":
      return "var(--color-status-a)";
    case "m":
    case "z":
    case "s":
      return "var(--color-status-m)";
    default:
      return "hsl(var(--primary-foreground))";
  }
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
        "text-[length:var(--fs-valor)] font-bold leading-none tracking-[-0.01em] tabular-nums",
        atenuado ? "text-white/35" : !color && "text-white",
      )}
      style={!atenuado && color ? { color } : undefined}
    >
      {valor}
    </div>
  );
}

function Tarjeta({
  tarjeta,
  status,
  ultima,
  ahora,
}: {
  tarjeta: TarjetaLectura;
  status: string | null | undefined;
  ultima: string | Date | null | undefined;
  ahora: Date;
}) {
  const { t, lectura, nombre } = tarjeta;
  const sinDatos = t.estado === "sindatos";
  const color = colorEstado(status);
  return (
    <article
      aria-label={nombre}
      className={cn(
        SUPERFICIE,
        "min-h-40 flex-col px-[clamp(14px,1.3vw,24px)] py-[clamp(10px,1.6vh,20px)] text-primary-foreground/80 lg:min-h-0",
      )}
    >
      <header className="flex items-start justify-between gap-2 leading-tight">
        <div className="min-w-0">
          <h3 className="text-[length:var(--fs-codigo)] font-bold">
            <ConSubindices texto={lectura.parametro} />
          </h3>
          <p className="truncate text-[length:var(--fs-nombre)] text-primary-foreground/60">
            {nombre}
          </p>
        </div>
        <span className="shrink-0 pt-[0.25em] text-[length:var(--fs-estado)] font-bold">
          {lectura.unidad}
        </span>
      </header>

      <div className="flex flex-1 items-center justify-center py-3">
        <Valor
          valor={formatoValor(lectura.valor, lectura.decimales)}
          color={color}
          atenuado={sinDatos}
        />
      </div>

      <p className="text-[length:var(--fs-estado)] font-bold">
        {sinDatos ? (
          sinLectura(ultima, ahora)
        ) : (
          <>
            Estado: <span style={{ color }}>{textoEstado(status)}</span>
          </>
        )}
      </p>
    </article>
  );
}

/**
 * El título de una sección, como en la página de antes de BAIRE-93: la barra
 * azul y las mayúsculas, del mismo color y tamaño.
 */
export function RotuloSeccion({
  id,
  children,
}: {
  id: string;
  children: ReactNode;
}) {
  return (
    <div className="flex shrink-0 items-center gap-3">
      <div className="h-6 w-1 rounded-full bg-primary" />
      <h2
        id={id}
        className="text-lg font-bold uppercase tracking-wider text-foreground sm:text-xl"
      >
        {children}
      </h2>
    </div>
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
  // registrado: el mismo cruce que Detallada y Frentes. NO, NO₂ y NOₓ van
  // primero, cada uno en su tarjeta.
  const tarjetas = tarjetasPorLectura(tarjetasOrdenadas(instrumentos, data));
  if (tarjetas.length === 0) return <SinAnalizadores />;
  const { columnas, filas } = grillaCompacta(tarjetas.length);
  // Una columna en el teléfono; desde md, la grilla fija. Desde lg las filas
  // reparten el alto de la sección; entre md y lg la página scrollea y cada
  // tarjeta tiene su alto mínimo.
  return (
    <div
      className="grid min-h-0 flex-1 grid-cols-1 gap-3 md:grid-cols-[repeat(var(--columnas),minmax(0,1fr))] lg:grid-rows-[repeat(var(--filas),minmax(0,1fr))]"
      style={{ "--columnas": columnas, "--filas": filas } as CSSProperties}
    >
      {tarjetas.map((tarjeta) => (
        <Tarjeta
          key={tarjeta.clave}
          tarjeta={tarjeta}
          status={data[CAMPO_STATUS[tarjeta.t.measurement]] as string | null}
          ultima={data.timestamps[tarjeta.t.measurement]}
          ahora={ahora}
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
    <div className="relative flex min-w-0 flex-col items-center overflow-hidden rounded-xl border border-primary/60 bg-white bg-gradient-to-br from-secondary/20 to-secondary/50 px-2 py-2 text-center lg:px-1 xl:px-2 text-primary shadow-sm shadow-black/30 backdrop-blur-sm transition-all duration-300 hover:shadow-md">
      {/* El rótulo arriba; el valor, centrado en el resto de la tarjeta. */}
      <div
        className="flex max-w-full items-center gap-1.5 text-[length:var(--fs-rotulo-tira)] font-semibold"
        title={m.nombre}
      >
        {/* Entre lg y xl las ocho tarjetas son angostas: sin ícono, el
            rótulo entra entero. */}
        <Icono
          className="size-[1.2em] shrink-0 text-primary/80 lg:hidden xl:block"
          aria-hidden
        />
        <span className="truncate">{CORTO[m.key] ?? m.nombre}</span>
      </div>
      <div className="flex flex-1 items-center py-[0.6vh]">
        <div
          className={cn(
            "flex items-baseline gap-1 text-[length:var(--fs-valor-meteo)] font-bold leading-none tabular-nums",
            valor == null && "text-primary/70",
          )}
        >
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
            <span className="text-[0.55em] font-medium text-primary/80">
              {viento ? cardinal(valor) : m.unidad}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}

/**
 * La meteorológica: ocho tarjetas en una fila desde lg, con el celeste, el
 * borde y la sombra de las tarjetas de antes de BAIRE-93.
 */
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
      className={cn("flex min-h-0 flex-col gap-3", className)}
    >
      <RotuloSeccion id="titulo-meteorologica">Meteorológica</RotuloSeccion>
      <div className="grid min-h-0 flex-1 grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-8 lg:gap-2 xl:gap-3">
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
