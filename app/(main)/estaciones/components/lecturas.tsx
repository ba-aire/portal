"use client";

import { useState } from "react";
import { ConSubindices } from "@/components/con-subindices";
import type { Dias } from "@/lib/location/dias";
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
import { Graficos } from "./grafico";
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

export const esAnormal = (e: EstadoFrente) =>
  e === "alarma" || e === "calibracion";

/**
 * Una lectura: su código, la unidad, el valor y la hora de la muestra. El estado lo
 * dicen el color del valor (celeste si está OK) y, si no lo está, también una pastilla,
 * con un halo en su punto si es una alarma; el OK queda para los lectores de pantalla. La curva es la del gráfico de abajo, que la
 * tarjeta elige. Miden lo mismo en todas las estaciones y pantallas. La única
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
    "flex min-w-0 flex-col justify-between px-3.5 pt-2.5 pb-2.5 text-left text-[#39666b] [container:tarjeta/inline-size] mediana:min-h-[104px]",
    SUPERFICIE,
    // Punteada si el equipo no transmite.
    sinDatos && "border-dashed border-[#8fa5b1]",
    // La elegida, con el borde del color de su estado.
    elegida && TONO[t.estado].borde,
    // Con el mouse encima se levanta: la misma sombra, más alta.
    onElegir
      ? "outline-hidden transition-shadow duration-150 ease-out hover:shadow-tarjeta-alta focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary focus-visible:outline-solid"
      : "col-span-2 mediana:col-span-1",
  );
  const contenido = (
    <>
      <span className="flex items-baseline justify-between gap-1.5">
        <b className={cn("font-bold text-primary", TEXTO_LECTURA.codigo)}>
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
        )}
        style={{ color: TONO[t.estado].valor }}
      >
        {l.valor == null ? "—" : formatoValor(l.valor, l.decimales)}
      </span>
      <span
        className={cn(
          // Si la pastilla no entra al lado de la hora, va abajo.
          "flex flex-wrap items-baseline justify-between gap-1.5 whitespace-nowrap font-medium leading-snug tabular-nums",
          TEXTO_LECTURA.estado,
          sinDatos && [TONO.sindatos.pastilla, "whitespace-normal"],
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
              // El margen negativo: la pastilla no agranda la tarjeta.
              <b
                className={cn(
                  "-my-0.5 inline-flex items-center gap-1.5 font-bold",
                  TONO[t.estado].pastilla,
                )}
              >
                <span
                  aria-hidden
                  className="relative size-[7px] shrink-0 rounded-full"
                  style={{ backgroundColor: TONO[t.estado].linea }}
                >
                  {t.estado === "alarma" && (
                    <span className="absolute inset-0 animate-halo rounded-full bg-inherit motion-reduce:hidden" />
                  )}
                </span>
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
  dias,
  ahora,
}: {
  tarjetas: TarjetaAnalizador[];
  historia: Historia | null;
  dias: Dias | null;
  ahora: number;
}) {
  const lecturas = lecturasDe(tarjetas);
  const [codigo, setCodigo] = useState("no2");
  const elegida =
    lecturas.find((x) => x.l.codigo === codigo) ?? lecturas[0] ?? null;

  return (
    <section
      aria-labelledby="contaminantes"
      className="flex min-h-0 min-w-0 flex-col gap-3"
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
          <div className="grid shrink-0 grid-cols-2 gap-3 mediana:grid-cols-4 ancha:grid-cols-5">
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
          <Graficos {...elegida} historia={historia} dias={dias} />
        </>
      )}
    </section>
  );
}
