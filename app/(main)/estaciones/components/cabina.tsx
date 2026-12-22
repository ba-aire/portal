import Link from "next/link";
import type { ReactNode } from "react";
import { ConSubindices } from "@/components/con-subindices";
import {
  plazoAlVencimiento,
  textoConcentracion,
  vigencia,
} from "@/lib/inventario/cilindros/presentacion";
import type {
  CilindroConectado,
  InstrumentoVigente,
} from "@/lib/location/instrumentos";
import type { FullLocationData } from "@/lib/location/models";
import { cn } from "@/lib/utils";
import { TEXTO } from "./escala";
import { oRaya, tieneMeteo } from "./meteorologica";
import { TituloSeccion } from "./seccion";

/** La temperatura de cabina que se busca, y los extremos de la barra. */
const REFERENCIA = { min: 20, max: 30 };
const ESCALA = { min: 15, max: 35 };
const enBarra = (t: number) =>
  `${Math.min(100, Math.max(0, ((t - ESCALA.min) / (ESCALA.max - ESCALA.min)) * 100))}%`;

function Temperatura({ t }: { t: number | null }) {
  return (
    <div>
      <div
        aria-hidden="true"
        className="relative mt-1.5 h-[5px] rounded-full bg-primary/12"
      >
        <span
          className="absolute inset-y-0 rounded-full bg-[#9cc9b8]"
          style={{
            left: enBarra(REFERENCIA.min),
            right: `calc(100% - ${enBarra(REFERENCIA.max)})`,
          }}
        />
        {t != null && (
          <span
            className="absolute -top-[3px] -ml-[1.5px] h-[11px] w-[3px] rounded-full bg-primary"
            style={{ left: enBarra(t) }}
          />
        )}
      </div>
      <p className={cn("mt-1 text-tenue", TEXTO.eje)}>
        <span className="sr-only">Referencia: </span>
        {REFERENCIA.min} a {REFERENCIA.max} °C
      </p>
    </div>
  );
}

function Lista({
  titulo,
  aclaracion,
  children,
}: {
  titulo: string;
  aclaracion?: string;
  children: ReactNode;
}) {
  return (
    <div>
      <div
        className={cn(
          "flex justify-between gap-3 pb-1 text-tenue",
          TEXTO.rotulo,
        )}
      >
        <h3 className="font-bold text-primary">{titulo}</h3>
        {aclaracion && <span>{aclaracion}</span>}
      </div>
      <ul>{children}</ul>
    </div>
  );
}

function Renglon({
  href,
  titulo,
  codigo,
  detalle,
  children,
}: {
  href: string;
  titulo: string;
  codigo: string;
  detalle: string;
  children: ReactNode;
}) {
  return (
    <li>
      <Link
        href={href}
        prefetch={false}
        title={titulo}
        className={cn(
          "group grid grid-cols-[44px_minmax(0,1fr)_auto] items-center gap-1.5 whitespace-nowrap border-t border-primary/12 py-1 outline-hidden focus-visible:ring-2 focus-visible:ring-primary tv:grid-cols-[56px_minmax(0,1fr)_auto] tv:py-2",
          TEXTO.lista,
        )}
      >
        <b className="group-hover:underline">
          <ConSubindices texto={codigo} />
        </b>
        <span className="truncate text-tenue">{detalle}</span>
        {children}
      </Link>
    </li>
  );
}

const GAS: Record<string, string> = { no: "NO", co: "CO", so2: "SO₂" };

/**
 * La cabina por dentro: temperatura y humedad (las mide la estación
 * meteorológica) y los cilindros conectados. Los analizadores no se repiten: su
 * estado está en cada tarjeta, o en cada frente.
 */
export function Cabina({
  data,
  instrumentos,
  cilindros,
  frentes,
}: {
  data: FullLocationData;
  instrumentos: InstrumentoVigente[] | null;
  cilindros: CilindroConectado[];
  frentes: boolean;
}) {
  const conAmbiente = tieneMeteo(data, instrumentos);
  if (!conAmbiente && !cilindros.length) return null;
  const titulo = (
    <TituloSeccion id="cabina" barra={frentes ? "bg-primary" : "bg-accent"}>
      Cabina
    </TituloSeccion>
  );
  const contenido = (
    <>
      {conAmbiente && (
        <dl className="grid grid-cols-2 gap-4 tabular-nums">
          <div>
            <dt className={cn("text-tenue", TEXTO.rotulo)}>Temp. cabina</dt>
            <dd className={cn("font-bold leading-tight", TEXTO.destacado)}>
              {oRaya(data.temp_in_mean, 1)}
              {data.temp_in_mean != null && " °C"}
            </dd>
            <dd>
              <Temperatura t={data.temp_in_mean ?? null} />
            </dd>
          </div>
          <div>
            <dt className={cn("text-tenue", TEXTO.rotulo)}>Hum. cabina</dt>
            <dd className={cn("font-bold leading-tight", TEXTO.destacado)}>
              {oRaya(data.hr_in_mean, 0)}
              {data.hr_in_mean != null && " %"}
            </dd>
          </div>
        </dl>
      )}
      {cilindros.length > 0 && (
        <Lista titulo="Cilindros conectados" aclaracion="vence en">
          {cilindros.map((c) => {
            const v = vigencia(c);
            return (
              <Renglon
                key={c.cilindro_id}
                href={`/inventario/cilindros/${c.cilindro_id}`}
                titulo="Ver la ficha del cilindro"
                codigo={GAS[c.parametro] ?? c.parametro.toUpperCase()}
                detalle={textoConcentracion(c)}
              >
                <span
                  className={cn(
                    "tabular-nums",
                    v === "vencido"
                      ? "font-bold text-[#c2214a]"
                      : v === "vence_pronto"
                        ? "font-bold text-[#8a5a00]"
                        : "text-tenue",
                  )}
                >
                  {v === "vencido"
                    ? "Vencido"
                    : c.dias_para_vencer === 0
                      ? "Hoy"
                      : plazoAlVencimiento(c)}
                </span>
              </Renglon>
            );
          })}
        </Lista>
      )}
    </>
  );

  if (frentes)
    return (
      <section
        aria-labelledby="cabina"
        className="flex min-h-0 min-w-0 flex-col gap-3 text-primary tv:gap-4"
      >
        {titulo}
        <div className="flex min-h-0 flex-col gap-3 overflow-y-auto rounded-[10px] border border-linea bg-white px-3.5 py-3 tv:px-[18px] tv:py-4">
          {contenido}
        </div>
      </section>
    );
  // El amarillo de siempre de la temperatura y la humedad de cabina.
  return (
    <section
      aria-labelledby="cabina"
      className="flex min-h-0 min-w-0 flex-col gap-2 overflow-y-auto rounded-xl border border-primary/25 [background-color:var(--color-gray-50)] bg-gradient-to-br from-accent/10 to-accent/20 shadow-sm shadow-primary/15 px-3.5 py-2.5 text-primary tv:gap-4 tv:px-[18px] tv:py-4"
    >
      {titulo}
      {contenido}
    </section>
  );
}
