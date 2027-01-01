"use client";

import { AlertTriangle } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { ReactNode } from "react";
import type { CatalogoInventario, Instrumento } from "@/lib/inventario/models";
import {
  fechaBuenosAires,
  nombreAparato,
  proveedorDelEquipo,
  sitioDelEquipo,
} from "@/lib/inventario/presentacion";
import { conUnidad } from "@/lib/inventario/repuestos/presentacion";
import type { Mantenimiento } from "@/lib/mantenimiento/models";
import {
  diasDesde,
  dondeSeHizo,
  pendientesDe,
  queSeMantuvo,
  textoLleva,
} from "@/lib/mantenimiento/presentacion";
import CambiarEstado from "../../inventario/components/cambiar-estado";
import {
  BotonVerFicha,
  TarjetaInventario,
} from "../../inventario/components/tarjeta";
import MarcoMantenimiento from "./marco";
import RegistrarMantenimiento from "./registrar-mantenimiento";
import { useMantenimientos } from "./use-mantenimiento";

const GRILLA =
  "grid content-start gap-3 @min-[640px]/marco:grid-cols-2 @min-[1100px]/marco:grid-cols-3";

/** «Correctivo #12», con link a su ficha. */
function LinkMantenimiento({ m }: { m: Mantenimiento }) {
  return (
    <Link
      href={`/mantenimiento/registro/${m.mantenimiento_id}`}
      className="font-medium text-accion underline-offset-4 hover:underline"
    >
      {m.tipo_nombre} #{m.mantenimiento_id}
    </Link>
  );
}

/** Lo que se llevó y todavía no volvió ni se usó. */
function Pendientes({ m }: { m: Mantenimiento }) {
  const p = pendientesDe(m.repuestos);
  if (p.length === 0)
    return <span className="text-muted-foreground">Ninguno</span>;
  return (
    <ul className="space-y-0.5">
      {p.map((r) => (
        <li key={r.repuesto_id} className="text-aviso-fuerte">
          {conUnidad(r.pendientes, r.unidad)} de {r.descripcion}
        </li>
      ))}
    </ul>
  );
}

/**
 * «En service»: lo que está afuera (en el laboratorio o en el service), el más
 * antiguo primero, con su proveedor, hace cuánto, la falla y los repuestos que
 * se llevó; y debajo, los mantenimientos abiertos en las estaciones. Un equipo
 * que salió sin su mantenimiento lo dice, con el botón para registrarlo. La
 * vuelta se registra con «Cambiar ubicación o estado», que cierra el
 * mantenimiento.
 */
export default function EnService({
  catalogo,
  puedeEditar,
}: {
  catalogo: CatalogoInventario | null;
  puedeEditar: boolean;
}) {
  const router = useRouter();
  const {
    mantenimientos,
    instrumentos,
    repuestos,
    error,
    cargando,
    reintentar,
    recargar,
  } = useMantenimientos();
  const nombres = catalogo ?? {};

  const afuera = (instrumentos ?? [])
    .filter((i) => i.estado === "en_mantenimiento")
    .sort((a, b) => (a.estado_desde ?? "").localeCompare(b.estado_desde ?? ""));
  const idsAfuera = new Set(afuera.map((i) => i.instrument_id));
  const abiertos = (mantenimientos ?? []).filter(
    (m) =>
      m.abierto &&
      !m.anulado &&
      (m.instrument_id === null || !idsAfuera.has(m.instrument_id)),
  );
  const mantDe = (i: Instrumento) =>
    (mantenimientos ?? []).find(
      (m) => m.mantenimiento_id === i.mantenimiento_abierto_id,
    ) ?? null;

  return (
    <MarcoMantenimiento
      titulo="Mantenimiento"
      descripcion="Los equipos que están en el laboratorio o en el service, desde cuándo y por qué, y los mantenimientos que siguen abiertos. La vuelta de un equipo se registra con «Cambiar ubicación o estado», que cierra su mantenimiento."
      catalogo={catalogo}
      cargando={cargando}
      error={error}
      onReintentar={reintentar}
      acciones={
        puedeEditar &&
        catalogo &&
        instrumentos && (
          <RegistrarMantenimiento
            catalogo={catalogo}
            instrumentos={instrumentos}
            repuestos={repuestos}
            onRegistrado={(id) => router.push(`/mantenimiento/registro/${id}`)}
          />
        )
      }
    >
      <section className="space-y-2">
        <h2 className="text-base font-semibold text-primary">
          En el laboratorio o en el service
          {instrumentos && (
            <span className="ml-2 text-sm font-normal text-muted-foreground">
              {afuera.length === 1 ? "1 equipo" : `${afuera.length} equipos`}
            </span>
          )}
        </h2>
        {instrumentos && afuera.length === 0 && (
          <p className="text-sm text-muted-foreground">
            No hay ningún equipo afuera: todos están en una estación.
          </p>
        )}
        <ul className={GRILLA}>
          {afuera.map((i) => {
            const m = mantDe(i);
            const dias = i.estado_desde ? diasDesde(i.estado_desde) : null;
            return (
              <li key={i.instrument_id}>
                <TarjetaInventario
                  href={`/inventario/equipos/${i.instrument_id}`}
                  titulo={nombreAparato(i)}
                  subtitulo={
                    i.estado_desde &&
                    `Salió el ${fechaBuenosAires(i.estado_desde)}`
                  }
                  insignia={
                    dias !== null && (
                      <span className="whitespace-nowrap rounded-md border border-aviso-borde bg-aviso-suave px-2 py-0.5 text-xs font-medium text-aviso-fuerte">
                        {textoLleva(dias)}
                      </span>
                    )
                  }
                  datos={[
                    [
                      "Dónde",
                      <span key="d">
                        {sitioDelEquipo(i, nombres)}
                        {proveedorDelEquipo(i) && (
                          <span className="text-muted-foreground">
                            {" "}
                            · {proveedorDelEquipo(i)}
                          </span>
                        )}
                      </span>,
                    ],
                    [
                      "Mantenimiento",
                      m ? (
                        <div key="m" className="space-y-0.5">
                          <LinkMantenimiento m={m} />
                          <p className="line-clamp-3 text-muted-foreground">
                            {m.descripcion}
                          </p>
                        </div>
                      ) : (
                        <span
                          key="m"
                          className="flex items-center gap-1.5 text-aviso-fuerte"
                        >
                          <AlertTriangle className="h-3.5 w-3.5" aria-hidden />
                          Sin mantenimiento registrado
                        </span>
                      ),
                    ],
                    ...(m
                      ? ([["Se llevó", <Pendientes key="p" m={m} />]] as [
                          string,
                          ReactNode,
                        ][])
                      : []),
                  ]}
                  acciones={
                    <>
                      {puedeEditar &&
                        catalogo &&
                        instrumentos &&
                        !m &&
                        i.movimiento_vigente_id !== null && (
                          <RegistrarMantenimiento
                            catalogo={catalogo}
                            instrumentos={instrumentos}
                            repuestos={repuestos}
                            instrumento={i}
                            salida={{
                              movimiento_id: i.movimiento_vigente_id,
                              instante: i.ubicado_desde ?? i.estado_desde ?? "",
                            }}
                            onRegistrado={recargar}
                            boton="salida"
                          />
                        )}
                      {puedeEditar && catalogo && instrumentos && (
                        <CambiarEstado
                          instrumento={i}
                          instrumentos={instrumentos}
                          catalogo={catalogo}
                          onRegistrado={recargar}
                          compacto
                        />
                      )}
                      <BotonVerFicha
                        href={`/inventario/equipos/${i.instrument_id}`}
                        de={`del equipo ${nombreAparato(i)}`}
                      />
                    </>
                  }
                />
              </li>
            );
          })}
        </ul>
      </section>

      <section className="space-y-2">
        <h2 className="text-base font-semibold text-primary">
          Abiertos en las estaciones o el laboratorio
          {mantenimientos && (
            <span className="ml-2 text-sm font-normal text-muted-foreground">
              {abiertos.length}
            </span>
          )}
        </h2>
        {mantenimientos && abiertos.length === 0 && (
          <p className="text-sm text-muted-foreground">
            No hay mantenimientos abiertos en las estaciones ni en el
            laboratorio.
          </p>
        )}
        <ul className={GRILLA}>
          {abiertos.map((m) => (
            <li key={m.mantenimiento_id}>
              <TarjetaInventario
                href={`/mantenimiento/registro/${m.mantenimiento_id}`}
                titulo={`${m.tipo_nombre} #${m.mantenimiento_id}`}
                subtitulo={queSeMantuvo(m)}
                insignia={
                  <span className="whitespace-nowrap rounded-md border border-aviso-borde bg-aviso-suave px-2 py-0.5 text-xs font-medium text-aviso-fuerte">
                    {textoLleva(m.dias)}
                  </span>
                }
                datos={[
                  ["Dónde", dondeSeHizo(m)],
                  [
                    "Qué",
                    <p key="q" className="line-clamp-3">
                      {m.descripcion}
                    </p>,
                  ],
                ]}
                acciones={
                  <BotonVerFicha
                    href={`/mantenimiento/registro/${m.mantenimiento_id}`}
                    de={`del mantenimiento #${m.mantenimiento_id}`}
                  />
                }
              />
            </li>
          ))}
        </ul>
      </section>
    </MarcoMantenimiento>
  );
}
