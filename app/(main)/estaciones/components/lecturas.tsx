"use client";

import { type CSSProperties, useState } from "react";
import { ConSubindices } from "@/components/con-subindices";
import type {
  EstadoFrente,
  Lectura,
  TarjetaAnalizador,
} from "@/lib/location/frentes";
import type { Historia } from "@/lib/location/historia";
import { cn } from "@/lib/utils";
import { Chispa } from "./chispa";
import { esHoraria, serieDe } from "./curvas";
import { TARJETA_ANGOSTA, TEXTO } from "./escala";
import { sinLectura, TONO, textoCorto, textoEstado } from "./estado";
import { formatoValor } from "./formato";
import { Grafico } from "./grafico";
import { TituloSeccion } from "./seccion";

/** El nombre de cada lectura, por su parameter_code. */
export const NOMBRE_LECTURA: Record<string, string> = {
  no: "Monóxido de nitrógeno",
  no2: "Dióxido de nitrógeno",
  nox: "Óxidos de nitrógeno",
  co: "Monóxido de carbono",
  so2: "Dióxido de azufre",
  o3: "Ozono",
  pm10: "Material particulado",
  pm25: "Material particulado",
};

/** Una lectura y el equipo del que viene: el de NOₓ da tres. */
export interface LecturaDeEquipo {
  t: TarjetaAnalizador;
  l: Lectura;
}

export const lecturasDe = (tarjetas: TarjetaAnalizador[]): LecturaDeEquipo[] =>
  tarjetas.flatMap((t) => t.lecturas.map((l) => ({ t, l })));

/**
 * Cuántas columnas: las que dejan filas parejas. Hasta cuatro, una fila; cinco,
 * seis y nueve, de a tres; el resto, de a cuatro.
 */
export function columnasLecturas(n: number): number {
  if (n <= 4) return Math.max(1, n);
  return n <= 6 || n === 9 ? 3 : 4;
}

export const esAnormal = (e: EstadoFrente) =>
  e === "alarma" || e === "calibracion";

/** El valor con su unidad y, si no está en OK, su estado al lado. */
export function ValorLectura({ t, l }: LecturaDeEquipo) {
  return (
    <span
      className="flex items-baseline gap-1 whitespace-nowrap tabular-nums"
      style={{ color: TONO[t.estado].texto }}
    >
      <b
        className={cn(
          "font-bold leading-[1.1] tracking-[-0.015em]",
          TEXTO.valor,
        )}
      >
        {l.valor == null ? "—" : formatoValor(l.valor, l.decimales)}
      </b>
      {l.valor != null && (
        <span className={cn("font-semibold", TEXTO.unidad)}>{l.unidad}</span>
      )}
      {esAnormal(t.estado) && (
        <span
          className={cn(
            "ml-1 self-center font-bold leading-tight",
            TEXTO.estado,
            TONO[t.estado].pastilla,
            TARJETA_ANGOSTA.estadoAlLado,
          )}
        >
          <span className={TARJETA_ANGOSTA.estadoEntero}>
            {textoEstado(t.status)}
          </span>
          <span className={TARJETA_ANGOSTA.estadoCorto} aria-hidden>
            {textoCorto(t.status)}
          </span>
        </span>
      )}
    </span>
  );
}

function Tarjeta({
  t,
  l,
  historia,
  ahora,
  elegida,
  gemela,
  onElegir,
}: LecturaDeEquipo & {
  historia: Historia | null;
  ahora: number;
  elegida: boolean;
  /** La acompaña en el gráfico: viene del mismo equipo que la elegida. */
  gemela: boolean;
  onElegir: () => void;
}) {
  const nombre = NOMBRE_LECTURA[l.codigo];
  const horaria = esHoraria(t);
  const sin = t.estado === "sindatos";
  return (
    <button
      type="button"
      aria-pressed={elegida}
      title={`Ver ${l.parametro} en el gráfico`}
      onClick={onElegir}
      className={cn(
        "min-w-0 flex-[1_1_calc((100%_-_(var(--col)_-_1)_*_12px)_/_var(--col)_-_1px)] rounded-[10px] border bg-white text-left outline-hidden transition-[border-color,box-shadow] [container:tarjeta/inline-size] hover:border-[#a9bdc8] focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1",
        sin
          ? "border-dashed border-[#b9c8d0] bg-transparent"
          : gemela
            ? "border-[#8fd0c6]"
            : "border-linea",
        elegida &&
          "border-[#17a08f] shadow-[0_0_0_1px_#17a08f] hover:border-[#17a08f]",
      )}
    >
      <span className="flex h-full flex-col gap-0.5 px-3 pt-2.5 pb-2">
        <span className="flex items-center justify-between gap-2">
          <span
            className={cn(
              "truncate font-semibold text-[#2f4a5a]",
              TEXTO.nombre,
              TARJETA_ANGOSTA.nombre,
            )}
          >
            <span className={TARJETA_ANGOSTA.sinNombre}>{nombre} (</span>
            <ConSubindices texto={l.parametro} />
            <span className={TARJETA_ANGOSTA.sinNombre}>)</span>
          </span>
          {esAnormal(t.estado) && (
            <span
              className={cn(
                "font-bold leading-tight",
                TEXTO.estado,
                TONO[t.estado].pastilla,
                TARJETA_ANGOSTA.estadoArriba,
              )}
            >
              {textoCorto(t.status)}
            </span>
          )}
        </span>
        <span className="flex items-baseline">
          <ValorLectura t={t} l={l} />
          {horaria && !sin && (
            <span
              className={cn("ml-auto pl-2 text-tenue", TEXTO.chico)}
              title="El BAM da un valor por hora: la curva es de las últimas 24 horas"
            >
              24 h
            </span>
          )}
        </span>
        {sin ? (
          <span className={cn("leading-snug text-tenue", TEXTO.chico)}>
            {sinLectura(t.ultima, ahora)}
          </span>
        ) : (
          <span className="mt-1 mb-0.5 block h-[34px] tv:h-[60px]">
            <Chispa
              serie={serieDe(t, historia, horaria ? "h24" : "h1")}
              codigo={l.codigo}
            />
          </span>
        )}
      </span>
    </button>
  );
}

/**
 * La vista Lecturas (BAIRE-164): una tarjeta por valor, que además elige qué se
 * ve en el gráfico de abajo. Con una sola lectura no hay nada que elegir: el
 * gráfico ocupa todo y su encabezado lleva el valor.
 */
export function Lecturas({
  tarjetas,
  historia,
  ahora,
}: {
  tarjetas: TarjetaAnalizador[];
  historia: Historia | null;
  ahora: number;
}) {
  const lecturas = lecturasDe(tarjetas);
  const [codigo, setCodigo] = useState("no2");
  const elegida =
    lecturas.find((x) => x.l.codigo === codigo) ?? lecturas[0] ?? null;

  return (
    <section
      aria-labelledby="contaminantes"
      className="flex min-h-0 min-w-0 flex-col gap-3 tv:gap-4"
    >
      <TituloSeccion id="contaminantes">Contaminantes</TituloSeccion>
      {!elegida ? (
        <p className={cn("text-tenue", TEXTO.dato)}>
          Esta estación no tiene analizadores instalados.
        </p>
      ) : (
        <>
          {lecturas.length > 1 && (
            <div
              className="flex flex-wrap gap-3 [--col:2] mediana:[--col:var(--columnas)]"
              style={
                {
                  "--columnas": columnasLecturas(lecturas.length),
                } as CSSProperties
              }
            >
              {lecturas.map((x) => (
                <Tarjeta
                  key={x.l.codigo}
                  {...x}
                  historia={historia}
                  ahora={ahora}
                  elegida={x === elegida}
                  gemela={x.t === elegida.t}
                  onElegir={() => setCodigo(x.l.codigo)}
                />
              ))}
            </div>
          )}
          <Grafico
            {...elegida}
            historia={historia}
            conValor={lecturas.length === 1}
          />
        </>
      )}
    </section>
  );
}
