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
import type { Historia } from "@/lib/location/historia";
import type { InstrumentoVigente } from "@/lib/location/instrumentos";
import type { FullLocationData } from "@/lib/location/models";
import { cn } from "@/lib/utils";
import { CurvaTarjeta } from "./curva-tarjeta";
import { METEO_ANGOSTA, RELLENO, TARJETA_ANGOSTA, TEXTO } from "./escala";
import { formatoValor } from "./graficos";
import { meteorologica } from "./items";
import { type SerieFila, serieDeFila } from "./serie";

/*
 * La vista Compacta (BAIRE-164, diseño elegido sobre maquetas el 2026-12-16):
 * una tarjeta por lectura (el analizador de NOₓ da tres: NO, NO₂ y NOₓ) y la
 * meteorológica en una tira, todo en una pantalla. Las tarjetas son las de siempre (el navy con su degradé); el color
 * es solo para lo anormal (ISA-101: lo normal no llama la atención), y un
 * equipo instalado que no transmite queda atenuado con el tiempo sin lectura,
 * en vez de desaparecer.
 */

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

/**
 * La tarjeta de siempre (la de antes de BAIRE-93, que es la identidad de la
 * página): el navy con su degradé, su borde claro y su sombra.
 */
export const SUPERFICIE =
  "relative flex overflow-hidden rounded-xl border border-border/60 bg-white bg-gradient-to-br from-primary to-primary/90 shadow-sm shadow-black/30 backdrop-blur-3xl transition-all duration-300 hover:shadow-md";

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
 * La grilla fija de la Compacta desde lg: cuatro columnas siempre, dos filas
 * o las que hagan falta (2026-12-17: con tres columnas hasta seis tarjetas,
 * Centenario, con seis, dejaba vacío el costado que La Boca, con ocho, llenaba).
 * Las celdas no dependen de cuántas tarjetas haya: todas las estaciones tienen
 * tarjetas del mismo tamaño, y una con un solo contaminante muestra una
 * tarjeta arriba a la izquierda y el resto vacío (decidido el 2026-12-16:
 * antes las tarjetas se estiraban para llenar la sección, y una sola ocupaba
 * toda la pantalla).
 */
export function grillaCompacta(n: number): { columnas: number; filas: number } {
  return { columnas: 4, filas: Math.max(2, Math.ceil(n / 4)) };
}

/** La proporción de todas las tarjetas de la página: 1,6 de ancho por 1 de alto. */
export const PROPORCION = 1.6;

/**
 * El alto que les queda a los contaminantes desde lg, en la grilla de la
 * página (`DataGrid`, que mide su tamaño): todo menos los dos títulos con su
 * separación (28 + 12 px cada uno), la separación entre secciones (16 px) y la
 * tira meteorológica, cuyo alto sale de su ancho: ocho tarjetas 1,6 : 1 con
 * `--meteo-gap` entre ellas y `--meteo-max` de tope (`escala.ts`). Con 4 px
 * de margen por redondeos.
 */
export const ALTO_CONTAMINANTES =
  "calc(100cqh - 100px - min((100cqw - 7 * var(--meteo-gap)) / 8, var(--meteo-max)) / 1.6)";

/**
 * El ancho de cada tarjeta desde lg: el que entra a lo ancho (las columnas y
 * sus separaciones de 12 px) y, con la proporción fija, a lo alto
 * (`ALTO_CONTAMINANTES`), el menor de los dos, entre el mínimo y el máximo de
 * la franja de pantalla (`--tarjeta-min`, `--tarjeta-max` de `escala.ts`).
 * Lo que sobra queda en blanco entre los contaminantes y la meteorológica,
 * que va siempre abajo de la pantalla.
 */
export function anchoTarjeta(columnas: number, filas: number): string {
  return `clamp(var(--tarjeta-min), min(calc((100cqw - ${(columnas - 1) * 12}px) / ${columnas}), calc((${ALTO_CONTAMINANTES} - ${(filas - 1) * 12}px) / ${filas} * ${PROPORCION})), var(--tarjeta-max))`;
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
        "font-bold leading-none tracking-[-0.01em] tabular-nums",
        TEXTO.valor,
        atenuado ? "text-white/35" : !color && "text-white",
      )}
      style={!atenuado && color ? { color } : undefined}
    >
      {valor}
    </div>
  );
}

/** OK no se dice: el estado aparece solo si es otro (alarma, calibración, mantenimiento). */
export function estadoAnormal(status: string | null | undefined): boolean {
  return !!status && status !== "k" && status !== "v";
}

/** El nombre que se ve: el de PM₂.₅ sin su «2.5», que ya dice el código. */
export function nombreVisible(nombre: string): string {
  return nombre.replace(/ 2\.5$/, "");
}

/** «Zero cal», «Alarma equipo»: en su color, sin «OK». */
function Estado({
  status,
  color,
  className,
}: {
  status: string | null | undefined;
  color: string;
  className?: string;
}) {
  return (
    <span
      className={cn("whitespace-nowrap font-bold", TEXTO.estado, className)}
      style={{ color }}
    >
      <span className="sr-only">Estado: </span>
      {textoEstado(status)}
    </span>
  );
}

function Tarjeta({
  tarjeta,
  status,
  ultima,
  ahora,
  serie,
}: {
  tarjeta: TarjetaLectura;
  status: string | null | undefined;
  ultima: string | Date | null | undefined;
  ahora: Date;
  serie: SerieFila;
}) {
  const { t, lectura, nombre } = tarjeta;
  const sinDatos = t.estado === "sindatos";
  const color = colorEstado(status);
  const i = Math.max(0, t.lecturas.indexOf(lectura));
  const anormal = !sinDatos && estadoAnormal(status);
  return (
    <article
      aria-label={nombre}
      className={cn(
        SUPERFICIE,
        "@container/tarjeta aspect-[1.6] text-primary-foreground/80",
      )}
    >
      {/* La letra y el relleno son los de la franja de pantalla
          (`escala.ts`), fijos: no crecen con la tarjeta. Arriba el nombre con
          su código, debajo el valor con su unidad (y el estado, si no es OK)
          y en el resto la curva de los últimos minutos (2026-12-21). */}
      <div
        className={cn(
          "flex size-full min-w-0 flex-col gap-1",
          RELLENO.px,
          RELLENO.py,
        )}
      >
        <header className="flex min-w-0 items-baseline justify-between gap-2">
          <h3
            className={cn(
              "flex min-w-0 flex-1 font-bold leading-tight",
              TEXTO.nombre,
            )}
            title={`${nombreVisible(nombre)} (${lectura.parametro})`}
          >
            {/* En una tarjeta angosta el nombre no entra: queda el código. */}
            <span className={cn("min-w-0 truncate", TARJETA_ANGOSTA.nombre)}>
              {nombreVisible(nombre)}
            </span>
            <span className="shrink-0 whitespace-pre">
              <span className={TARJETA_ANGOSTA.nombre}> (</span>
              <ConSubindices texto={lectura.parametro} />
              <span className={TARJETA_ANGOSTA.nombre}>)</span>
            </span>
          </h3>
          {/* En una tarjeta angosta el estado no entra al lado del valor
              (bajaba a otra línea y la curva quedaba en ~10 px): va acá, al
              lado del código, que es lo único que queda en esta línea. */}
          {anormal && (
            <Estado
              status={status}
              color={color}
              className={TARJETA_ANGOSTA.estadoArriba}
            />
          )}
        </header>

        <div className="flex flex-wrap items-baseline gap-x-1.5 leading-none">
          <Valor
            valor={formatoValor(lectura.valor, lectura.decimales)}
            color={color}
            atenuado={sinDatos}
          />
          <span
            className={cn(
              "font-bold",
              TEXTO.unidad,
              sinDatos && "text-white/35",
            )}
            style={sinDatos ? undefined : { color }}
          >
            {lectura.unidad}
          </span>
          {anormal && (
            <Estado
              status={status}
              color={color}
              className={cn("ml-1.5", TARJETA_ANGOSTA.estadoAlLado)}
            />
          )}
        </div>

        <CurvaTarjeta
          valores={serie.lineas[i] ?? []}
          marcas={serie.marcas}
          horaria={serie.horaria}
          decimales={lectura.decimales}
          unidad={lectura.unidad}
          colores={{
            ok: colorEstado("k"),
            calibracion: colorEstado("m"),
            alarma: colorEstado("a"),
          }}
          aviso={sinDatos ? sinLectura(ultima, ahora) : undefined}
        />
      </div>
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
  semibold = false,
}: {
  id: string;
  children: ReactNode;
  /** «Meteorológica» era semibold; «Contaminantes», bold. */
  semibold?: boolean;
}) {
  return (
    <div className="flex shrink-0 items-center gap-3">
      <div className="h-6 w-1 rounded-full bg-primary" />
      <h2
        id={id}
        className={cn(
          "text-lg uppercase tracking-wider text-foreground sm:text-xl",
          semibold ? "font-semibold" : "font-bold",
        )}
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
  historia = null,
}: {
  data: FullLocationData;
  instrumentos: InstrumentoVigente[];
  ahora: Date;
  /** La de `useHistoria`: las curvas. Sin ella, los ejes vacíos. */
  historia?: Historia | null;
}) {
  // Los instalados (aunque no transmitan) y lo que transmite sin estar
  // registrado: el mismo cruce que Detallada y Frentes. NO, NO₂ y NOₓ van
  // primero, cada uno en su tarjeta.
  const tarjetas = tarjetasPorLectura(tarjetasOrdenadas(instrumentos, data));
  if (tarjetas.length === 0) return <SinAnalizadores />;
  const { columnas, filas } = grillaCompacta(tarjetas.length);
  // Debajo de lg (la página scrollea) tantas columnas como entren con el
  // ancho mínimo de la franja, cada una hasta su máximo (`escala.ts`): una
  // en un teléfono chico, dos en uno grande, tres en una tablet. Desde lg, la
  // grilla fija de dos filas, con el ancho que entra a lo ancho y a lo alto
  // de la sección (`anchoTarjeta`); lo que sobra queda en blanco.
  return (
    <div>
      <div
        className="grid grid-cols-[repeat(auto-fill,minmax(var(--tarjeta-min),1fr))] content-start gap-3 lg:grid-cols-[repeat(var(--columnas),var(--ancho-tarjeta))]"
        style={
          {
            "--columnas": columnas,
            "--ancho-tarjeta": anchoTarjeta(columnas, filas),
          } as CSSProperties
        }
      >
        {tarjetas.map((tarjeta) => (
          <Tarjeta
            key={tarjeta.clave}
            tarjeta={tarjeta}
            status={data[CAMPO_STATUS[tarjeta.t.measurement]] as string | null}
            ultima={data.timestamps[tarjeta.t.measurement]}
            ahora={ahora}
            serie={serieDeFila(tarjeta.t, historia)}
          />
        ))}
      </div>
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
    <div className="@container/meteo relative aspect-[1.6] min-w-0 overflow-hidden rounded-xl border border-primary/60 bg-white bg-gradient-to-br from-secondary/20 to-secondary/50 text-center text-primary shadow-sm shadow-black/30 backdrop-blur-sm transition-all duration-300 hover:shadow-md">
      {/* El rótulo arriba; el valor, centrado en el resto de la tarjeta, con
          la letra de la franja de pantalla (`escala.ts`). */}
      <div className="flex size-full flex-col items-center px-2 py-2">
        <div
          className={cn(
            "flex max-w-full items-center gap-1.5 font-semibold",
            TEXTO.meteoRotulo,
            METEO_ANGOSTA.rotulo,
          )}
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
        <div className="flex min-h-0 flex-1 items-center">
          <div
            className={cn(
              "flex items-baseline gap-1 font-bold leading-none tabular-nums",
              TEXTO.meteoValor,
              METEO_ANGOSTA.valor,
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
              <span
                className={cn(
                  "font-semibold text-primary/80",
                  TEXTO.meteoUnidad,
                )}
              >
                {viento ? cardinal(valor) : m.unidad}
              </span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

/**
 * La meteorológica: ocho tarjetas en una fila desde lg, con el celeste, el
 * borde y la sombra de las tarjetas de antes de BAIRE-93.
 */
/**
 * Ancho de cada tarjeta de la meteorológica cuando va al costado (Frentes con
 * el marco apaisado): cuatro filas en el alto de la grilla (`cqh`), menos el
 * rótulo (40 px con su separación) y tres separaciones, a 1,6 : 1, entre el
 * mínimo y el máximo de la franja.
 */
export const ANCHO_METEO_LATERAL =
  "clamp(var(--meteo-min), calc((100cqh - 40px - 3 * var(--meteo-gap)) / 4 * 1.6), var(--meteo-max))";

export function TiraMeteorologica({
  data,
  lateral = false,
  className,
}: {
  data: FullLocationData;
  /** Al costado, en dos columnas, cuando el marco es apaisado (`apaisado:`). */
  lateral?: boolean;
  className?: string;
}) {
  return (
    <section
      aria-labelledby="titulo-meteorologica"
      className={cn("flex flex-col gap-3", className)}
      style={
        lateral
          ? ({ "--meteo-lateral": ANCHO_METEO_LATERAL } as CSSProperties)
          : undefined
      }
    >
      <RotuloSeccion id="titulo-meteorologica" semibold>
        Meteorológica
      </RotuloSeccion>
      <div
        className={cn(
          "grid grid-cols-[repeat(2,minmax(var(--meteo-min),var(--meteo-max)))] gap-(--meteo-gap) sm:grid-cols-[repeat(4,minmax(var(--meteo-min),var(--meteo-max)))] lg:grid-cols-[repeat(8,minmax(var(--meteo-min),var(--meteo-max)))]",
          lateral && "apaisado:grid-cols-[repeat(2,var(--meteo-lateral))]!",
        )}
      >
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
