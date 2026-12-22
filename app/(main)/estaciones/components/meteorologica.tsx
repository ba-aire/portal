import type { ReactNode } from "react";
import type { InstrumentoVigente } from "@/lib/location/instrumentos";
import type { FullLocationData } from "@/lib/location/models";
import { cn } from "@/lib/utils";
import { TEXTO } from "./escala";
import { sinLectura } from "./estado";
import { cardinal, formatoValor } from "./formato";
import { FrenteDavis } from "./frentes/davis";
import { TituloSeccion } from "./seccion";

/** Los datos de la estación meteorológica: rótulo, campo, unidad, decimales. */
const DATOS = [
  ["Temp.", "temp_mean", "°C", 1],
  ["Humedad", "hr_mean", "%", 0],
  ["Presión", "pa_mean", "hPa", 0],
  ["Lluvia", "lluvia_mean", "mm", 1],
  ["Rad. solar", "rs_mean", "W/m²", 0],
  ["UV", "uv_mean", "", 0],
] as const;

/** «8,2», o una raya si no hay lectura. */
export const oRaya = (v: number | null | undefined, d: number, raya = "—") =>
  v == null ? raya : formatoValor(v, d);

/**
 * Si la cabina tiene estación meteorológica: la estadía vigente o, si faltara,
 * que lleguen datos. Sin poder leer el inventario no se afirma que no tiene.
 */
export const tieneMeteo = (
  data: FullLocationData,
  instrumentos: InstrumentoVigente[] | null,
) =>
  !instrumentos ||
  instrumentos.some((i) => i.measurement === "meteo") ||
  data.freshness?.meteo === "fresh";

/** La brújula: la flecha apunta hacia dónde va el viento. */
function Brujula({ grados }: { grados: number | null }) {
  return (
    <svg
      viewBox="0 0 76 76"
      aria-hidden="true"
      className="size-[76px] shrink-0 fill-tenue text-[11px] font-semibold tv:size-24"
    >
      <circle cx="38" cy="38" r="25" fill="#fff" stroke="#b9ddd6" />
      {(
        [
          ["N", 38, 9],
          ["E", 70, 42],
          ["S", 38, 75],
          ["O", 6, 42],
        ] as const
      ).map(([p, x, y]) => (
        <text key={p} x={x} y={y} textAnchor="middle">
          {p}
        </text>
      ))}
      {grados != null && (
        <g
          transform={`rotate(${(grados + 180) % 360} 38 38)`}
          className="fill-primary stroke-primary"
        >
          <path d="M38 20 L45 40 L38 36 L31 40Z" strokeWidth="0" />
          <path d="M38 36V55" strokeWidth="2.5" strokeLinecap="round" />
        </g>
      )}
    </svg>
  );
}

function Panel({ data }: { data: FullLocationData }) {
  const dv = data.dv_mean ?? null;
  return (
    <>
      <div className="my-1 flex items-center gap-3.5 tabular-nums">
        <Brujula grados={dv} />
        <dl>
          <dt className={cn("text-tenue", TEXTO.rotulo)}>Vel. viento</dt>
          <dd className={cn("font-bold leading-tight", TEXTO.destacado)}>
            {oRaya(data.vv_mean, 1)}{" "}
            <span className={cn("font-semibold text-tenue", TEXTO.rotulo)}>
              m/s
            </span>
          </dd>
          <div className={cn("mt-0.5 flex gap-1.5", TEXTO.rotulo)}>
            <dt className="text-tenue">Dir. viento</dt>
            <dd className="font-bold">
              {dv == null ? "—" : `${formatoValor(dv, 0)}° ${cardinal(dv)}`}
            </dd>
          </div>
        </dl>
      </div>
      <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-3 tabular-nums ancha:max-tv:mt-1.5 ancha:max-tv:gap-y-1.5 tv:gap-y-5">
        {DATOS.map(([rotulo, campo, unidad, decimales]) => (
          <div key={campo} className="whitespace-nowrap leading-tight">
            <dt className={cn("text-tenue", TEXTO.rotulo)}>{rotulo}</dt>
            <dd className={cn("mt-0.5 font-bold", TEXTO.meteo)}>
              {oRaya(data[campo], decimales)}
              {data[campo] != null && unidad && (
                <span
                  className={cn("ml-1 font-semibold text-tenue", TEXTO.rotulo)}
                >
                  {unidad}
                </span>
              )}
            </dd>
          </div>
        ))}
      </dl>
    </>
  );
}

function Caja({
  className,
  children,
}: {
  className: string;
  children: ReactNode;
}) {
  return (
    <section
      aria-labelledby="meteorologica"
      className={cn(
        "shrink-0 rounded-xl border px-3.5 py-2.5 text-primary tv:px-[18px] tv:py-4",
        className,
      )}
    >
      {children}
    </section>
  );
}

/**
 * La estación meteorológica: en Lecturas, un panel turquesa; en Frentes, la
 * consola del equipo. Si la cabina no tiene una, se dice, en vez de mostrar un
 * recuadro vacío que parecería una falla.
 */
export function Meteorologica({
  data,
  instrumentos,
  ahora,
  frente,
}: {
  data: FullLocationData;
  instrumentos: InstrumentoVigente[] | null;
  ahora: number;
  frente: boolean;
}) {
  if (!tieneMeteo(data, instrumentos))
    return (
      <Caja className="border-dashed border-[#b5c4cc]">
        <TituloSeccion
          id="meteorologica"
          barra="bg-[#b5c4cc]"
          className="text-tenue"
        >
          Meteorológica
        </TituloSeccion>
        <p className={cn("mt-2 leading-snug text-tenue", TEXTO.rotulo)}>
          Esta cabina no cuenta con estación meteorológica. Tampoco hay
          temperatura ni humedad de cabina, porque las mide ese mismo equipo.
        </p>
      </Caja>
    );

  const viva = data.freshness?.meteo === "fresh";
  const ultima = data.timestamps.meteo ?? null;
  if (frente)
    return (
      <section
        aria-labelledby="meteorologica"
        className="flex min-w-0 shrink-0 flex-col gap-3 text-primary tv:gap-4"
      >
        <TituloSeccion id="meteorologica">Meteorológica</TituloSeccion>
        <FrenteDavis
          data={data}
          instrumento={
            instrumentos?.find((i) => i.measurement === "meteo") ?? null
          }
          viva={viva}
          ultima={ultima ? new Date(ultima) : null}
        />
      </section>
    );

  // El celeste original. Es translúcido: la base casi blanca, la que tenía la
  // página, evita que se mezcle con el fondo.
  return (
    <Caja className="border-primary/10 [background-color:var(--color-gray-50)] bg-gradient-to-br from-secondary/20 to-secondary/50 shadow-tarjeta">
      <TituloSeccion id="meteorologica" barra="bg-[#3fb8a8]">
        Meteorológica
      </TituloSeccion>
      {!viva && (
        <p className={cn("mt-1.5 font-bold text-tenue", TEXTO.rotulo)}>
          {sinLectura(ultima ? new Date(ultima) : null, ahora)}
        </p>
      )}
      <Panel data={data} />
    </Caja>
  );
}
