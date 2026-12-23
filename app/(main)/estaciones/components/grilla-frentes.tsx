"use client";

import Link from "next/link";
import { type CSSProperties, useId, useRef } from "react";
import type { TarjetaAnalizador } from "@/lib/location/frentes";
import type { Historia } from "@/lib/location/historia";
import { cn } from "@/lib/utils";
import { TEXTO } from "./escala";
import { desdeCuando, TONO, textoEstado } from "./estado";
import { formatoValor, horaMinuto } from "./formato";
import {
  DatosFicha,
  datosDeFicha,
  nombreEquipo,
  urlFicha,
  useCerrarConEscape,
} from "./frentes/ficha";
import { FrenteAnalizador } from "./frentes/frente-analizador";
import { TituloSeccion } from "./seccion";

/**
 * Hasta tres equipos, uno debajo del otro con sus datos al lado; desde cuatro,
 * dos columnas solo con los frentes, y los datos aparecen al pasar el mouse.
 */
export const enDosColumnas = (n: number) => n > 3;

/** La última fila abre el recuadro hacia arriba: abajo no hay lugar. */
export const abreHaciaArriba = (i: number, n: number) =>
  i >= 2 * (Math.ceil(n / 2) - 1);

/** Lo que muestra el frente, en palabras: es el nombre del link. */
function descripcion(t: TarjetaAnalizador) {
  const valores = t.lecturas
    .map(
      (l) => `${l.parametro} ${formatoValor(l.valor, l.decimales)} ${l.unidad}`,
    )
    .join(", ");
  const destino = t.instrumento ? "Ver la ficha" : "Ver el inventario";
  return `${nombreEquipo(t.instrumento)}: ${valores}. Estado: ${textoEstado(t.status)}. ${destino}`;
}

function Equipo({
  t,
  historia,
  dos,
  arriba,
  unico,
}: {
  t: TarjetaAnalizador;
  historia: Historia | null;
  dos: boolean;
  arriba: boolean;
  unico: boolean;
}) {
  const id = useId();
  const ref = useRef<HTMLAnchorElement>(null);
  const { cerrado, abrir } = useCerrarConEscape(ref);
  const desde = desdeCuando(historia?.minutos[t.measurement], t.estado);
  return (
    <Link
      ref={ref}
      href={urlFicha(t.instrumento)}
      prefetch={false}
      aria-label={descripcion(t)}
      aria-describedby={id}
      onMouseLeave={abrir}
      onBlur={abrir}
      className={cn(
        "fr",
        dos ? "fr--dos" : "fr--fila",
        unico && "fr--unico",
        arriba && "fr--arriba",
        cerrado && "fr--cerrado",
        `fr--${t.estado}`,
      )}
    >
      <div className="fr-hueco">
        <FrenteAnalizador t={t} />
      </div>
      <div className="fr-ficha" id={id}>
        <div className="flex items-baseline justify-between gap-2 pb-1.5">
          <h3 className={cn("truncate font-semibold", TEXTO.equipo)}>
            {nombreEquipo(t.instrumento)}
          </h3>
          <span
            className={cn(
              "shrink-0 font-semibold leading-tight",
              `fr-estado--${t.estado}`,
              TEXTO.chico,
              TONO[t.estado].pastilla,
            )}
          >
            {textoEstado(t.status)}
            {desde && !desde.antes && ` · ${horaMinuto(desde.t)}`}
          </span>
        </div>
        {t.instrumento ? (
          <DatosFicha
            filas={datosDeFicha(t.instrumento, { conLimite: unico })}
          />
        ) : (
          <p
            className={cn(
              "fr-aviso whitespace-normal pb-1.5 text-tenue",
              TEXTO.rotulo,
            )}
          >
            Llegan sus lecturas, pero no está registrado en esta estación: hay
            que darlo de alta en el inventario.
          </p>
        )}
      </div>
    </Link>
  );
}

/**
 * La vista Frentes (BAIRE-164): los equipos como se ven en la cabina, con su
 * pantalla en vivo. Uno en alarma o en calibración lleva un borde fijo de ese
 * color. Cada frente lleva a la ficha del equipo en el inventario.
 */
export function GrillaFrentes({
  tarjetas,
  historia,
}: {
  tarjetas: TarjetaAnalizador[];
  historia: Historia | null;
}) {
  const n = tarjetas.length;
  const dos = enDosColumnas(n);
  return (
    <section
      aria-labelledby="analizadores"
      className="flex min-h-0 min-w-0 flex-col gap-3 text-primary tv:gap-4"
    >
      <TituloSeccion id="analizadores" suelto>
        Analizadores
      </TituloSeccion>
      {n === 0 ? (
        <p className={cn("text-tenue", TEXTO.dato)}>
          Esta estación no tiene analizadores instalados.
        </p>
      ) : (
        <div
          className={cn(
            "frentes",
            dos ? "frentes--dos" : "frentes--filas",
            n === 1 && "frentes--uno",
          )}
          style={{ "--filas": Math.ceil(n / 2) } as CSSProperties}
        >
          {tarjetas.map((t, i) => (
            <Equipo
              key={t.measurement}
              t={t}
              historia={historia}
              dos={dos}
              arriba={dos && abreHaciaArriba(i, n)}
              unico={n === 1}
            />
          ))}
        </div>
      )}
    </section>
  );
}
