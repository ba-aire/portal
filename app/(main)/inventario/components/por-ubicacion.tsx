"use client";

import { MapPin, PackageOpen } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import type { CatalogoInventario } from "@/lib/inventario/models";
import {
  agruparPorUbicacion,
  filtrarInstrumentos,
  formatearBuenosAires,
  nombreAparato,
} from "@/lib/inventario/presentacion";
import { nombreEquipo } from "@/lib/revision/presentacion";
import { Buscador, FilaFiltros, Selector, TODAS } from "./filtros";
import MarcoInventario from "./marco";
import RegistrarMovimiento from "./registrar-movimiento";
import { useInventario } from "./use-inventario";

const FUERA = "__fuera__";

/**
 * La vista de todos los días: qué hay en cada cabina y qué está fuera de
 * ellas, con mudar, retirar e instalar a mano.
 */
export default function PorUbicacion({
  catalogo,
  puedeEditar,
}: {
  catalogo: CatalogoInventario | null;
  puedeEditar: boolean;
}) {
  const { instrumentos, error, cargando, recargar } = useInventario();
  const [lugar, setLugar] = useState(TODAS);
  const [texto, setTexto] = useState("");

  const estaciones = catalogo?.estaciones ?? [];
  const grupos = useMemo(
    () =>
      agruparPorUbicacion(
        filtrarInstrumentos(instrumentos ?? [], { texto }),
        estaciones,
      ).filter(
        (g) =>
          lugar === TODAS ||
          (lugar === FUERA
            ? g.station_code === null
            : g.station_code === lugar),
      ),
    [instrumentos, estaciones, texto, lugar],
  );
  const buscando = texto.trim() !== "";

  return (
    <MarcoInventario
      titulo="Inventario"
      descripcion="Qué equipo hay en cada cabina y desde cuándo: de acá sale a qué aparato se atribuye cada minuto medido. Un movimiento con fecha pasada se recalcula solo en la próxima corrida del pipeline (cada 5 minutos). Las horas son de Buenos Aires."
      catalogo={catalogo}
      puedeEditar={puedeEditar}
      cargando={cargando}
      error={error}
      onRecargar={recargar}
    >
      <FilaFiltros>
        <Selector
          id="ubicacion-lugar"
          etiqueta="Ubicación"
          valor={lugar}
          onCambio={setLugar}
          opciones={[
            ...estaciones.map((e) => ({
              valor: e.station_code,
              texto: e.station_name,
            })),
            { valor: FUERA, texto: "Fuera de cabina" },
          ]}
        />
        <Buscador id="ubicacion-buscar" valor={texto} onCambio={setTexto} />
      </FilaFiltros>

      {instrumentos && (
        <div className="grid items-start gap-4 lg:grid-cols-2 2xl:grid-cols-3">
          {grupos
            // Buscando, una cabina sin coincidencias no aporta nada.
            .filter((g) => !buscando || g.instrumentos.length > 0)
            .map((g) => (
              <section
                key={g.station_code ?? FUERA}
                aria-labelledby={`lugar-${g.station_code ?? FUERA}`}
                className="rounded-lg border bg-white shadow-sm"
              >
                <header className="flex items-baseline justify-between gap-2 border-b px-4 py-3">
                  <h2
                    id={`lugar-${g.station_code ?? FUERA}`}
                    className="flex items-center gap-2 font-semibold text-primary"
                  >
                    {g.station_code ? (
                      <MapPin className="h-4 w-4" />
                    ) : (
                      <PackageOpen className="h-4 w-4" />
                    )}
                    {g.station_code ? `Cabina ${g.nombre}` : g.nombre}
                  </h2>
                  <span className="text-xs text-muted-foreground">
                    {g.instrumentos.length === 1
                      ? "1 equipo"
                      : `${g.instrumentos.length} equipos`}
                  </span>
                </header>
                {g.station_code === null && (
                  <p className="px-4 pt-3 text-xs text-muted-foreground">
                    Dados de alta y todavía no instalados, o retirados de su
                    cabina. Por ahora no se registra en qué lugar están
                    (depósito, laboratorio o service externo).
                  </p>
                )}
                {g.instrumentos.length === 0 ? (
                  <p className="px-4 py-3 text-sm text-muted-foreground">
                    {g.station_code
                      ? "No hay equipos instalados."
                      : "No hay equipos fuera de cabina."}
                  </p>
                ) : (
                  <ul className="divide-y">
                    {g.instrumentos.map((i) => (
                      <li
                        key={i.instrument_id}
                        className="flex flex-wrap items-center gap-x-3 gap-y-1 px-4 py-2"
                      >
                        {i.measurement && (
                          <span className="w-24 shrink-0 text-sm font-semibold">
                            {nombreEquipo(i.measurement)}
                          </span>
                        )}
                        <div className="min-w-0 flex-1">
                          <Link
                            href={`/inventario/equipos/${i.instrument_id}`}
                            className="text-sm text-primary underline-offset-4 hover:underline"
                          >
                            {nombreAparato(i)}
                          </Link>
                          {i.instalado_desde && (
                            <p className="text-xs text-muted-foreground">
                              desde {formatearBuenosAires(i.instalado_desde)}
                            </p>
                          )}
                        </div>
                        {puedeEditar && catalogo && (
                          <RegistrarMovimiento
                            instrumento={i}
                            catalogo={catalogo}
                            onRegistrado={recargar}
                          />
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            ))}
        </div>
      )}
    </MarcoInventario>
  );
}
