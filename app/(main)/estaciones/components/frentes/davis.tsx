"use client";

import Link from "next/link";
import { useId, useRef } from "react";
import type { InstrumentoVigente } from "@/lib/location/instrumentos";
import type { FullLocationData } from "@/lib/location/models";
import { cn } from "@/lib/utils";
import { TEXTO } from "../escala";
import { TEMPERATURA_CABINA, TONO } from "../estado";
import {
  cardinal,
  diaMes,
  formatoValor,
  horaMinuto,
  horaSegundos,
} from "../formato";
import {
  DatosFicha,
  datosDeFicha,
  nombreEquipo,
  urlFicha,
  useCerrarConEscape,
} from "./ficha";
import "./frentes.css";
import "./davis.css";

const TINTA = "#182019";
const TECLAS = ["TEMP", "HUM", "WIND", "RAIN", "BAR", "2ND"];

/** Un dato de la pantalla; sin lectura, los dos guiones de un LCD. */
const lcd = (v: number | null | undefined, decimales: number) =>
  v == null ? "--" : formatoValor(v, decimales);

/**
 * La rosa de los vientos de la consola: la velocidad en el medio y una flecha en
 * el borde, del lado del que viene el viento.
 */
function Rosa({ dv, vv }: { dv: number | null; vv: number | null }) {
  return (
    <svg viewBox="0 0 100 100" aria-hidden="true" fill={TINTA}>
      <circle
        cx="50"
        cy="50"
        r="38"
        fill="none"
        stroke={TINTA}
        strokeWidth="1.4"
      />
      {Array.from({ length: 16 }, (_, i) => i * 22.5)
        .filter((g) => g % 90 !== 0)
        .map((g) => (
          <path
            key={g}
            d="M50 8V12"
            transform={`rotate(${g} 50 50)`}
            stroke={TINTA}
            strokeWidth="1.2"
          />
        ))}
      {(
        [
          ["N", 50, 10],
          ["E", 95, 54],
          ["S", 50, 99.5],
          ["O", 5.5, 54],
        ] as const
      ).map(([p, x, y]) => (
        <text key={p} x={x} y={y} textAnchor="middle" fontSize="11">
          {p}
        </text>
      ))}
      {dv != null && (
        <path d="M43.5 13.5H56.5L50 26Z" transform={`rotate(${dv} 50 50)`} />
      )}
      <text x="50" y="56" textAnchor="middle" fontSize="22">
        {lcd(vv, 1)}
      </text>
      <text x="50" y="68" textAnchor="middle" fontSize="11">
        m/s
      </text>
    </svg>
  );
}

function Dato({
  rotulo,
  valor,
  unidad,
  grande = false,
}: {
  rotulo: string;
  valor: string;
  unidad?: string;
  grande?: boolean;
}) {
  return (
    <>
      <span className="dv-rotulo">{rotulo}</span>
      <span className={cn("dv-valor", grande && "dv-valor--grande")}>
        {valor}
        {unidad && <small>{unidad}</small>}
      </span>
    </>
  );
}

/** «ALTA» o «BAJA» si la cabina está fuera de lo que se busca. */
const avisoCabina = (t: number | null | undefined) =>
  t == null
    ? null
    : t > TEMPERATURA_CABINA.max
      ? "ALTA"
      : t < TEMPERATURA_CABINA.min
        ? "BAJA"
        : null;

/**
 * La consola de la estación meteorológica, con sus datos en vivo y, como la real, la
 * temperatura y la humedad de adentro. Si esa temperatura se sale de lo que se busca,
 * lo dice y su casillero se invierte.
 */
export function FrenteDavis({
  data,
  instrumento,
  viva,
  ultima,
}: {
  data: FullLocationData;
  instrumento: InstrumentoVigente | null;
  /** Está transmitiendo. */
  viva: boolean;
  ultima: Date | null;
}) {
  const id = useId();
  const ref = useRef<HTMLAnchorElement>(null);
  const { cerrado, abrir } = useCerrarConEscape(ref);
  const dv = data.dv_mean ?? null;
  const nombre = instrumento ? nombreEquipo(instrumento) : "Davis Vantage Pro2";
  const viento = dv == null ? "--" : `${formatoValor(dv, 0)}° ${cardinal(dv)}`;
  const aviso = avisoCabina(data.temp_in_mean);
  const descripcion = viva
    ? [
        `temperatura ${lcd(data.temp_mean, 1)} °C`,
        `humedad ${lcd(data.hr_mean, 0)} %`,
        `viento ${lcd(data.vv_mean, 1)} m/s, ${viento}`,
        `presión ${lcd(data.pa_mean, 0)} hPa`,
        `lluvia ${lcd(data.lluvia_mean, 1)} mm`,
        `radiación solar ${lcd(data.rs_mean, 0)} W/m²`,
        `UV ${lcd(data.uv_mean, 0)}`,
        `en la cabina, ${lcd(data.temp_in_mean, 1)} °C${aviso ? ` (${aviso.toLowerCase()})` : ""} y humedad ${lcd(data.hr_in_mean, 0)} %`,
      ].join(", ")
    : "sin lectura";
  return (
    <Link
      ref={ref}
      href={urlFicha(instrumento)}
      prefetch={false}
      aria-label={`${nombre}: ${descripcion}. Ver la ficha`}
      aria-describedby={id}
      onMouseLeave={abrir}
      onBlur={abrir}
      className={cn("davis", cerrado && "fr--cerrado")}
    >
      <div className="dv" aria-hidden="true">
        <div className="dv-marca">
          <b>DAVIS</b>
          <span>Vantage Pro2</span>
        </div>
        <div className="dv-lcd">
          <div className="dv-hora">
            <span>{viva && ultima ? horaSegundos(ultima) : "SIN DATOS"}</span>
            {ultima && (
              <span>
                {viva ? diaMes(ultima) : `desde ${horaMinuto(ultima)}`}
              </span>
            )}
          </div>
          <div className="dv-arriba">
            <Rosa dv={dv} vv={data.vv_mean ?? null} />
            <div>
              <Dato
                rotulo="TEMP."
                valor={lcd(data.temp_mean, 1)}
                unidad="°C"
                grande
              />
              <Dato rotulo="HUMEDAD" valor={lcd(data.hr_mean, 0)} unidad="%" />
            </div>
          </div>
          <div className="dv-abajo">
            <div>
              <Dato rotulo="DIR. VIENTO" valor={viento} />
            </div>
            <div>
              <Dato
                rotulo="PRESIÓN"
                valor={lcd(data.pa_mean, 0)}
                unidad="hPa"
              />
            </div>
            <div>
              <Dato
                rotulo="RAD. SOLAR"
                valor={lcd(data.rs_mean, 0)}
                unidad="W/m²"
              />
            </div>
            <div>
              <Dato rotulo="UV" valor={lcd(data.uv_mean, 0)} />
            </div>
            <div className={cn(aviso && "dv-invertido")}>
              <Dato
                rotulo={aviso ? `TEMP. CABINA ${aviso}` : "TEMP. CABINA"}
                valor={lcd(data.temp_in_mean, 1)}
                unidad="°C"
              />
            </div>
            <div>
              <Dato
                rotulo="HUM. CABINA"
                valor={lcd(data.hr_in_mean, 0)}
                unidad="%"
              />
            </div>
            <div className="dv-lluvia">
              <Dato
                rotulo="LLUVIA"
                valor={lcd(data.lluvia_mean, 1)}
                unidad="mm"
              />
            </div>
          </div>
        </div>
        <div className="dv-teclas">
          {TECLAS.map((t) => (
            <span key={t}>{t}</span>
          ))}
        </div>
      </div>
      <div className="fr-ficha" id={id}>
        <div className="flex items-baseline justify-between gap-2 pb-1.5">
          <h3 className={cn("font-semibold", TEXTO.equipo)}>{nombre}</h3>
          <span
            className={cn(
              "font-semibold",
              viva ? "fr-estado--ok" : "fr-estado--sindatos",
              TEXTO.chico,
              TONO[viva ? "ok" : "sindatos"].pastilla,
            )}
          >
            {viva ? "OK" : "Sin lectura"}
          </span>
        </div>
        <DatosFicha filas={datosDeFicha(instrumento, { conRango: false })} />
      </div>
    </Link>
  );
}
