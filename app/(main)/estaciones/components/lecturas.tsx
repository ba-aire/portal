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
import { esHoraria } from "./curvas";
import { TARJETA_ANGOSTA, TEXTO, TEXTO_LECTURA } from "./escala";
import { sinLectura, TONO, textoCorto, textoEstado } from "./estado";
import { formatoValor, horaDelBam, horaSegundos } from "./formato";
import { Grafico } from "./grafico";
import { SUPERFICIE } from "./seccion";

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
 * Cuántas tarjetas van por fila: tres si alcanzan para una sola fila, o cuatro.
 * Las tarjetas no se estiran para llenar la fila: todas miden lo mismo y, con la
 * relación de aspecto fija, una fila toma cerca del 25 % del alto y dos, del 40 %.
 * Con cinco van tres arriba y dos abajo, y las dos filas toman la mitad.
 */
export const columnasLecturas = (n: number): number =>
  n <= 3 || n === 5 ? 3 : 4;

export const esAnormal = (e: EstadoFrente) =>
  e === "alarma" || e === "calibracion";

/**
 * Una lectura: su código, la unidad, el valor y la hora de la muestra. El estado lo
 * dice el color de la línea de arriba y, si no es OK, también un texto (2026-12-23);
 * el OK queda para los lectores de pantalla. La curva es la del gráfico de abajo,
 * que la tarjeta elige. La letra es proporcional a la tarjeta (`LECTURA`). La única
 * de su estación no elige nada y no es un botón.
 */
function Tarjeta({
  t,
  l,
  ahora,
  elegida,
  onElegir,
}: LecturaDeEquipo & {
  ahora: number;
  elegida: boolean;
  onElegir?: () => void;
}) {
  const sinDatos = t.estado === "sindatos";
  const clase = cn(
    "flex min-w-0 flex-col justify-between px-3.5 pt-2.5 pb-2.5 text-left text-[#4a626f] [container:tarjeta/inline-size] mediana:aspect-[1.85] tv:px-5 tv:py-4",
    SUPERFICIE,
    TONO[t.estado].borde,
    // Todo punteado, sin la línea de arriba, si el equipo no transmite.
    sinDatos && "border-dashed border-[#8fa5b1] bg-none",
    // El color de fondo es solo para lo que no está OK: así salta a la vista. OK, un
    // gris muy claro con un granulado fino.
    t.estado === "ok"
      ? "tarjeta-granulada"
      : "bg-[color-mix(in_srgb,var(--linea)_9%,white)]",
    // La elegida, con una marca navy en el borde de abajo, hacia el gráfico.
    elegida &&
      "relative after:absolute after:bottom-0 after:left-1/2 after:h-1 after:w-1/3 after:-translate-x-1/2 after:rounded-t after:bg-primary",
    // Con el mouse encima se levanta: la misma sombra, más alta.
    onElegir
      ? "outline-hidden transition-shadow duration-150 ease-out hover:shadow-tarjeta-alta focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary focus-visible:outline-solid"
      : "col-span-2 mediana:col-span-1",
  );
  const contenido = (
    <>
      <span className="flex items-baseline justify-between gap-1.5">
        <b className={cn("font-bold", TEXTO_LECTURA.codigo)}>
          <span className="sr-only">{NOMBRE_LECTURA[l.codigo]} </span>
          <ConSubindices texto={l.parametro} />
        </b>
        <span className={cn("font-medium", TEXTO_LECTURA.unidad)}>
          ({l.unidad})
        </span>
      </span>
      <span
        className={cn(
          "my-1 block font-bold leading-[1.1] tracking-[-0.015em] tabular-nums",
          TEXTO_LECTURA.valor,
          sinDatos ? TONO.sindatos.letra : "text-primary",
        )}
      >
        {l.valor == null ? "—" : formatoValor(l.valor, l.decimales)}
      </span>
      <span
        className={cn(
          "flex items-baseline justify-between gap-1.5 whitespace-nowrap font-medium leading-snug tabular-nums",
          TEXTO_LECTURA.estado,
          sinDatos && [TONO.sindatos.letra, "whitespace-normal"],
        )}
      >
        {sinDatos || !t.ultima ? (
          sinLectura(t.ultima, ahora)
        ) : (
          <>
            {/* La hora de la muestra, no la de la página. El BAM da el promedio de
                una hora: se nombra esa hora. */}
            <span>
              {esHoraria(t)
                ? `${horaDelBam(t.ultima)} · 1 h`
                : horaSegundos(t.ultima)}
            </span>
            {t.estado === "ok" ? (
              <span className="sr-only">Estado: {textoEstado(t.status)}</span>
            ) : (
              <b className={cn("font-bold", TONO[t.estado].letra)}>
                <span className={TARJETA_ANGOSTA.estadoEntero}>
                  {textoEstado(t.status)}
                </span>
                <span className={TARJETA_ANGOSTA.estadoCorto} aria-hidden>
                  {textoCorto(t.status)}
                </span>
              </b>
            )}
          </>
        )}
      </span>
    </>
  );
  if (!onElegir) return <div className={clase}>{contenido}</div>;
  return (
    <button
      type="button"
      aria-pressed={elegida}
      onClick={onElegir}
      className={clase}
    >
      {contenido}
    </button>
  );
}

/**
 * La vista Lecturas (BAIRE-164): una tarjeta por valor, que además elige qué se
 * ve en el gráfico de abajo.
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
      <h2 id="contaminantes" className="sr-only">
        Contaminantes
      </h2>
      {!elegida ? (
        <p className={cn("text-tenue", TEXTO.dato)}>
          Esta estación no tiene analizadores instalados.
        </p>
      ) : (
        <>
          <div
            className="grid shrink-0 grid-cols-2 gap-3 mediana:grid-cols-[repeat(var(--columnas),minmax(0,1fr))]"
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
                ahora={ahora}
                elegida={lecturas.length > 1 && x === elegida}
                onElegir={
                  lecturas.length > 1 ? () => setCodigo(x.l.codigo) : undefined
                }
              />
            ))}
          </div>
          <Grafico {...elegida} historia={historia} />
        </>
      )}
    </section>
  );
}
