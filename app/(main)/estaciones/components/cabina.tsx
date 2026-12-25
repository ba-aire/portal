import { Droplets, Thermometer } from "lucide-react";
import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";
import { ConSubindices } from "@/components/con-subindices";
import {
  plazoAlVencimiento,
  textoConcentracion,
  vigencia,
} from "@/lib/inventario/cilindros/presentacion";
import type { TarjetaAnalizador } from "@/lib/location/frentes";
import type {
  CilindroConectado,
  InstrumentoVigente,
} from "@/lib/location/instrumentos";
import type { FullLocationData } from "@/lib/location/models";
import { cn } from "@/lib/utils";
import { TEXTO } from "./escala";
import { TONO, textoCorto } from "./estado";
import { nombreEquipo, urlFicha } from "./frentes/ficha";
import { RenglonDato, tieneMeteo } from "./meteorologica";
import { SUPERFICIE, TituloSeccion } from "./seccion";

/** La temperatura de cabina que se busca, y los extremos de la barra. */
const REFERENCIA = { min: 20, max: 30 };
const ESCALA = { min: 15, max: 35 };
const enBarra = (t: number) =>
  `${Math.min(100, Math.max(0, ((t - ESCALA.min) / (ESCALA.max - ESCALA.min)) * 100))}%`;

/** Dónde cae la temperatura, con la banda que se busca en verde. */
function BarraTemperatura({ t }: { t: number | null }) {
  const banda = `Se busca de ${REFERENCIA.min} a ${REFERENCIA.max} °C`;
  return (
    <div
      role="img"
      aria-label={banda}
      title={banda}
      className="relative h-[5px] w-16 rounded-full bg-primary/12"
    >
      <span
        className="absolute inset-y-0 rounded-full bg-[#0a8f6c]"
        style={{
          left: enBarra(REFERENCIA.min),
          right: `calc(100% - ${enBarra(REFERENCIA.max)})`,
        }}
      />
      {t != null && (
        <span
          className="absolute -top-[3px] -ml-[1.5px] h-[11px] w-[3px] rounded-full bg-primary ring-1 ring-white"
          style={{ left: enBarra(t) }}
        />
      )}
    </div>
  );
}

/**
 * Una lista de la cabina. Con dos columnas, el encabezado y los renglones se abren
 * con el alto que sobre, de 24 a 34 px cada renglón, y ahí paran: lo que queda, abajo.
 */
function Lista({
  titulo,
  aclaracion,
  renglones,
  children,
}: {
  titulo: string;
  aclaracion?: string;
  renglones: number;
  children: ReactNode;
}) {
  return (
    <div
      className="ancha:flex ancha:max-h-[calc(40px+var(--renglones)*34px)] ancha:grow-(--renglones) ancha:flex-col"
      style={{ "--renglones": renglones } as CSSProperties}
    >
      <div
        className={cn(
          "flex items-end justify-between gap-3 pb-1 text-tenue ancha:max-h-10 ancha:grow ancha:pb-0.5",
          TEXTO.rotulo,
        )}
      >
        <h3 className="font-bold text-primary">{titulo}</h3>
        {aclaracion && <span>{aclaracion}</span>}
      </div>
      <ul className="ancha:flex ancha:grow-(--renglones) ancha:flex-col">
        {children}
      </ul>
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
    <li className="ancha:flex ancha:max-h-[34px] ancha:grow">
      <Link
        href={href}
        prefetch={false}
        title={titulo}
        className={cn(
          "group grid w-full grid-cols-[44px_minmax(0,1fr)_auto] items-center gap-1.5 whitespace-nowrap border-t border-primary/12 py-1 outline-hidden ancha:min-h-6 ancha:py-0 focus-visible:ring-2 focus-visible:ring-primary",
          TEXTO.lista,
        )}
      >
        <b className="group-hover:underline [&_sub]:text-[85%]">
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
 * El estado de un equipo en su renglón. OK, lo de siempre, es un punto y el texto; la
 * pastilla queda para lo que no está OK, y así se ve sin leer la lista.
 */
function Estado({ tarjeta }: { tarjeta: TarjetaAnalizador }) {
  const ok = tarjeta.estado === "ok";
  return (
    <span
      className={cn(
        "font-semibold leading-tight",
        TEXTO.chico,
        ok
          ? "flex items-center gap-1.5 text-[#08765a]"
          : TONO[tarjeta.estado].pastilla,
      )}
    >
      {ok && (
        <span
          aria-hidden="true"
          className="size-[7px] rounded-full bg-[#0a8f6c]"
        />
      )}
      {textoCorto(tarjeta.status)}
    </span>
  );
}

/**
 * Los analizadores que miden en la cabina, con su estado de ahora y cuántos están OK.
 * La estación meteorológica tiene su propio panel, justo arriba.
 */
function EquiposMidiendo({ tarjetas }: { tarjetas: TarjetaAnalizador[] }) {
  return (
    <Lista
      titulo="Equipos midiendo"
      aclaracion={`${tarjetas.filter((t) => t.estado === "ok").length} de ${tarjetas.length} OK`}
      renglones={tarjetas.length}
    >
      {tarjetas.map((t) => (
        <Renglon
          key={t.measurement}
          href={urlFicha(t.instrumento)}
          titulo={
            t.instrumento
              ? "Ver la ficha del equipo"
              : "Llegan lecturas, pero el equipo no está registrado: ver el inventario"
          }
          // El de NOₓ da tres lecturas: la última es la que le da nombre.
          codigo={t.lecturas[t.lecturas.length - 1].parametro}
          detalle={nombreEquipo(t.instrumento)}
        >
          <Estado tarjeta={t} />
        </Renglon>
      ))}
    </Lista>
  );
}

/**
 * La cabina por dentro: temperatura y humedad (las mide la estación
 * meteorológica), los equipos que miden y los cilindros conectados. En Frentes
 * no va la lista de equipos: están dibujados al lado.
 */
export function Cabina({
  data,
  instrumentos,
  tarjetas,
  cilindros,
  frentes,
}: {
  data: FullLocationData;
  /** Null si no se pudieron leer: sin ellos no hay lista de equipos. */
  instrumentos: InstrumentoVigente[] | null;
  tarjetas: TarjetaAnalizador[];
  cilindros: CilindroConectado[];
  frentes: boolean;
}) {
  const conAmbiente = tieneMeteo(data, instrumentos);
  const conEquipos = !frentes && instrumentos != null && tarjetas.length > 0;
  if (!conAmbiente && !conEquipos && !cilindros.length) return null;
  const titulo = (
    <TituloSeccion id="cabina" suelto={frentes}>
      Cabina
    </TituloSeccion>
  );
  const contenido = (
    <>
      {conAmbiente && (
        <dl className="tabular-nums ancha:flex ancha:max-h-16 ancha:grow-2 ancha:flex-col">
          <RenglonDato
            icono={Thermometer}
            rotulo="Temperatura"
            valor={data.temp_in_mean}
            decimales={1}
            unidad="°C"
          >
            <BarraTemperatura t={data.temp_in_mean ?? null} />
          </RenglonDato>
          <RenglonDato
            icono={Droplets}
            rotulo="Humedad"
            valor={data.hr_in_mean}
            decimales={0}
            unidad="%"
          />
        </dl>
      )}
      {conEquipos && <EquiposMidiendo tarjetas={tarjetas} />}
      {cilindros.length > 0 && (
        <Lista
          titulo="Cilindros conectados"
          aclaracion="Vence en"
          renglones={cilindros.length}
        >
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
                      ? "font-bold text-[#b83646]"
                      : v === "vence_pronto"
                        ? "font-bold text-[#805c00]"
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
        className="flex min-h-0 min-w-0 flex-col gap-3 text-primary"
      >
        {titulo}
        <div className="flex min-h-0 flex-col gap-3 overflow-y-auto rounded-lg border border-border bg-white px-3.5 py-3 shadow-tarjeta">
          {contenido}
        </div>
      </section>
    );
  // Con dos columnas llega hasta abajo, a la par del gráfico; el contenido se abre
  // hasta un tope y queda arriba.
  return (
    <section
      aria-labelledby="cabina"
      className={cn(
        "flex min-w-0 shrink-0 flex-col gap-2 px-3.5 py-2.5 text-primary ancha:grow ancha:gap-1.5 ancha:py-2",
        SUPERFICIE,
      )}
    >
      {titulo}
      {contenido}
    </section>
  );
}
