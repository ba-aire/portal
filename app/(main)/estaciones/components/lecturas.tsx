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
import { TARJETA_ANGOSTA, TEXTO } from "./escala";
import { sinLectura, TONO, textoCorto, textoEstado } from "./estado";
import { formatoValor } from "./formato";
import { Grafico } from "./grafico";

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
 * Con cinco van tres arriba y dos centradas abajo, y las dos filas toman la mitad.
 */
export const columnasLecturas = (n: number): number =>
  n <= 3 || n === 5 ? 3 : 4;

export const esAnormal = (e: EstadoFrente) =>
  e === "alarma" || e === "calibracion";

/**
 * Una lectura: su código, la unidad, el valor de ahora y el estado del equipo.
 * Nada más (2026-12-22): la curva es la del gráfico de abajo, que la tarjeta
 * elige. La única de su estación no elige nada y no es un botón.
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
    "flex min-w-0 flex-col justify-between rounded-xl border border-primary bg-gradient-to-br from-primary to-[#25485c] px-3.5 pt-2.5 pb-2.5 text-left shadow-tarjeta [container:tarjeta/inline-size] mediana:aspect-[1.85] tv:px-5 tv:py-4",
    // Punteado si el equipo no transmite. La elegida lleva un anillo del color de
    // su estado, el mismo de su curva, separado de la tarjeta.
    sinDatos && "border-dashed border-[#8fa5b1]",
    onElegir
      ? "outline-hidden transition-shadow hover:shadow-tarjeta-alta focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary focus-visible:outline-solid"
      : "col-span-2",
    elegida && [
      "ring-[3px] ring-offset-2 ring-offset-white focus-visible:outline-offset-[6px]",
      TONO[t.estado].elegida,
    ],
  );
  const contenido = (
    <>
      <span className="flex items-baseline justify-between gap-1.5">
        <b className={cn("font-bold text-white", TEXTO.codigo)}>
          <span className="sr-only">{NOMBRE_LECTURA[l.codigo]} </span>
          <ConSubindices texto={l.parametro} />
        </b>
        <span className={cn("font-medium text-[#d3e2ec]", TEXTO.unidad)}>
          ({l.unidad})
        </span>
      </span>
      <span
        className={cn(
          "my-1 block font-bold leading-[1.1] tracking-[-0.015em] tabular-nums",
          TEXTO.valor,
          TONO[t.estado].noche,
        )}
      >
        {l.valor == null ? "—" : formatoValor(l.valor, l.decimales)}
      </span>
      <span
        className={cn(
          "block font-medium leading-snug",
          TEXTO.estado,
          sinDatos && TONO.sindatos.noche,
        )}
      >
        {sinDatos ? (
          sinLectura(t.ultima, ahora)
        ) : (
          <>
            <span className="text-[#d3e2ec]">Estado: </span>
            <b className={cn("font-bold", TONO[t.estado].noche)}>
              <span className={TARJETA_ANGOSTA.estadoEntero}>
                {textoEstado(t.status)}
              </span>
              <span className={TARJETA_ANGOSTA.estadoCorto} aria-hidden>
                {textoCorto(t.status)}
              </span>
            </b>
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
      title={`Ver ${NOMBRE_LECTURA[l.codigo]} (${l.parametro}) en el gráfico`}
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
            // Cada tarjeta ocupa dos pistas: así la segunda fila de cinco puede
            // empezar media tarjeta más adentro y quedar centrada.
            className={cn(
              "grid shrink-0 grid-cols-2 gap-3 mediana:grid-cols-[repeat(calc(var(--columnas)*2),minmax(0,1fr))] mediana:*:col-span-2",
              lecturas.length === 5 && "mediana:[&>:nth-child(4)]:col-start-2",
            )}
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
