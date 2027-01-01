import {
  CloudRain,
  Droplets,
  Gauge,
  type LucideIcon,
  Sun,
  SunMedium,
  Thermometer,
} from "lucide-react";
import type { ReactNode } from "react";
import { SUPERFICIE } from "@/components/pagina";
import type { InstrumentoVigente } from "@/lib/location/instrumentos";
import type { FullLocationData } from "@/lib/location/models";
import { cn } from "@/lib/utils";
import { TEXTO, TEXTO_LECTURA } from "./escala";
import { CELESTE_OSCURO, sinLectura } from "./estado";
import { cardinalEntero, formatoValor } from "./formato";
import { FrenteDavis } from "./frentes/davis";
import { TituloSeccion } from "./seccion";

/** Los demás datos de la estación meteorológica: ícono, rótulo, campo, unidad, decimales. */
const DATOS: ReadonlyArray<
  readonly [
    LucideIcon,
    string,
    keyof Pick<
      FullLocationData,
      | "temp_mean"
      | "hr_mean"
      | "pa_mean"
      | "lluvia_mean"
      | "rs_mean"
      | "uv_mean"
    >,
    string,
    number,
  ]
> = [
  [Thermometer, "Temperatura", "temp_mean", "°C", 1],
  [Droplets, "Humedad", "hr_mean", "%", 0],
  [Gauge, "Presión", "pa_mean", "hPa", 0],
  [CloudRain, "Lluvia", "lluvia_mean", "mm", 1],
  [Sun, "Rad. solar", "rs_mean", "W/m²", 0],
  [SunMedium, "Índice UV", "uv_mean", "", 0],
];

/** «8,2», o una raya si no hay lectura. */
const oRaya = (v: number | null | undefined, d: number, raya = "—") =>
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

/** Las marcas de la brújula cada 10°, más largas cada 30; donde va una letra, ninguna. */
const MARCAS = Array.from({ length: 36 }, (_, i) => i * 10).filter(
  (g) => g % 90 !== 0,
);

/** La brújula: la flecha apunta hacia dónde va el viento. */
function Brujula({ grados }: { grados: number | null }) {
  return (
    <svg
      viewBox="0 0 88 88"
      aria-hidden="true"
      className="size-[88px] shrink-0 fill-tenue text-[12px] font-semibold"
    >
      <circle cx="44" cy="44" r="42.5" fill="#f0f8f6" stroke="#dce5ea" />
      {MARCAS.map((g) => (
        <path
          key={g}
          d={g % 30 === 0 ? "M44 4V10" : "M44 4V8"}
          stroke={g % 30 === 0 ? "#6f8794" : "#8fa5b1"}
          strokeWidth="1.2"
          transform={`rotate(${g} 44 44)`}
        />
      ))}
      {(
        [
          ["N", 44, 14],
          ["E", 78, 48],
          ["S", 44, 82],
          ["O", 10, 48],
        ] as const
      ).map(([p, x, y]) => (
        <text
          key={p}
          x={x}
          y={y}
          textAnchor="middle"
          className={p === "N" ? "fill-primary font-bold" : undefined}
        >
          {p}
        </text>
      ))}
      {grados != null && (
        <g
          transform={`rotate(${(grados + 180) % 360} 44 44)`}
          fill={CELESTE_OSCURO}
        >
          <path d="M44 21 L52.5 46 L44 41 L35.5 46Z" />
          <path
            d="M44 41V64"
            stroke={CELESTE_OSCURO}
            strokeWidth="2.6"
            strokeLinecap="round"
          />
        </g>
      )}
    </svg>
  );
}

/**
 * Un dato medido en un renglón: el ícono, el rótulo y, a la derecha, el valor con su
 * unidad. También en Cabina, que le suma algo delante del valor (`children`).
 */
export function RenglonDato({
  icono: Icono,
  rotulo,
  valor,
  decimales,
  unidad,
  children,
}: {
  icono: LucideIcon;
  rotulo: string;
  valor: number | null | undefined;
  decimales: number;
  unidad: string;
  children?: ReactNode;
}) {
  return (
    <div
      className={cn(
        "flex items-center gap-2 whitespace-nowrap border-t border-primary/12 py-1 text-tenue first:border-t-0 ancha:max-h-8 ancha:min-h-6 ancha:grow ancha:py-0",
        TEXTO.lista,
      )}
    >
      <dt className="flex grow items-center gap-2">
        <Icono aria-hidden className="size-[15px]" color={CELESTE_OSCURO} />
        {rotulo}
      </dt>
      <dd className="flex items-center gap-3">
        {children}
        <span>
          <b className={cn("text-primary", TEXTO.dato)}>
            {oRaya(valor, decimales)}
          </b>
          {valor != null && unidad && ` ${unidad}`}
        </span>
      </dd>
    </div>
  );
}

/**
 * El viento es el dato principal, porque es el que explica las lecturas: la brújula y,
 * al lado, la velocidad del tamaño de un valor medido y de dónde viene, en palabras.
 * Los demás datos, en renglones con el valor a la derecha, como las listas de Cabina.
 */
function Panel({ data }: { data: FullLocationData }) {
  const dv = data.dv_mean ?? null;
  return (
    <dl className="mt-2 tabular-nums ancha:flex ancha:grow ancha:flex-col">
      <div className="flex items-center gap-4 pb-2.5 leading-tight">
        <Brujula grados={dv} />
        <div className="whitespace-nowrap">
          <dt className={cn("text-tenue", TEXTO.rotulo)}>Viento</dt>
          <dd
            className={cn(
              "font-semibold tracking-[-0.015em]",
              TEXTO_LECTURA.valor,
            )}
          >
            {oRaya(data.vv_mean, 1)}
            {data.vv_mean != null && (
              <span
                className={cn(
                  "ml-1 font-medium tracking-normal text-tenue",
                  TEXTO.rotulo,
                )}
              >
                m/s
              </span>
            )}
          </dd>
          <dd className={cn("mt-0.5 text-tenue", TEXTO.rotulo)}>
            {dv == null ? (
              "Sin dirección"
            ) : (
              <>
                Del <b className="text-primary">{cardinalEntero(dv)}</b>
                {` · ${formatoValor(dv, 0)}°`}
              </>
            )}
          </dd>
        </div>
      </div>
      {DATOS.map(([icono, rotulo, campo, unidad, decimales]) => (
        <RenglonDato
          key={campo}
          icono={icono}
          rotulo={rotulo}
          valor={data[campo]}
          decimales={decimales}
          unidad={unidad}
        />
      ))}
    </dl>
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
      className={cn("shrink-0 px-3.5 py-2.5 text-primary", className)}
    >
      {children}
    </section>
  );
}

/**
 * La estación meteorológica: en Lecturas, un panel; en Frentes, la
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
      <Caja className="rounded-lg border border-dashed border-primary/25">
        <TituloSeccion id="meteorologica" className="text-tenue">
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
        className="flex min-w-0 shrink-0 flex-col gap-3 text-primary"
      >
        <TituloSeccion id="meteorologica" suelto>
          Meteorológica
        </TituloSeccion>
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

  return (
    <Caja
      className={cn(
        SUPERFICIE,
        // Con lugar crece hasta un tope: más separada se leería como datos sueltos.
        "ancha:flex ancha:grow ancha:flex-col ancha:pb-1.5",
        viva ? "ancha:max-h-[330px]" : "ancha:max-h-[352px]",
      )}
    >
      <TituloSeccion id="meteorologica">Meteorológica</TituloSeccion>
      {!viva && (
        <p className={cn("mt-1.5 font-bold text-tenue", TEXTO.rotulo)}>
          {sinLectura(ultima ? new Date(ultima) : null, ahora)}
        </p>
      )}
      <Panel data={data} />
    </Caja>
  );
}
