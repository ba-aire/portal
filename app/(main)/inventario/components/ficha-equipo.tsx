"use client";

import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { Badge } from "@/components/ui/badge";
import type { CatalogoInventario } from "@/lib/inventario/models";
import {
  formatearBuenosAires,
  nombreAparato,
  nombreLugar,
} from "@/lib/inventario/presentacion";
import MarcoInventario from "./marco";
import RegistrarMovimiento from "./registrar-movimiento";
import TablaMovimientos from "./tabla-movimientos";
import { useInventario } from "./use-inventario";

function Dato({ termino, children }: { termino: string; children: ReactNode }) {
  return (
    <div className="grid grid-cols-[9rem_1fr] gap-2 py-1.5 text-sm">
      <dt className="text-muted-foreground">{termino}</dt>
      <dd>{children}</dd>
    </div>
  );
}

/**
 * La ficha de un equipo: qué es, dónde está y su historia. Es el lugar donde
 * se van a sumar el mantenimiento y las alarmas (ADR 0019 de infra). Los
 * cilindros de gas patrón no son equipos: tienen su propia vista.
 */
export default function FichaEquipo({
  id,
  catalogo,
  puedeEditar,
}: {
  id: number;
  catalogo: CatalogoInventario | null;
  puedeEditar: boolean;
}) {
  const { instrumentos, movimientos, error, cargando, recargar } =
    useInventario({ movimientos: true, instrument_id: id });
  const equipo = instrumentos?.find((i) => i.instrument_id === id) ?? null;
  const estaciones = catalogo?.estaciones ?? [];
  const nombre = equipo
    ? nombreAparato(equipo)
    : movimientos?.[0]
      ? nombreAparato(movimientos[0])
      : `Equipo ${id}`;

  return (
    <MarcoInventario
      titulo="Ficha del equipo"
      descripcion="Sus datos, dónde está y todo lo que se registró de él. Las horas son de Buenos Aires."
      catalogo={catalogo}
      puedeEditar={puedeEditar}
      cargando={cargando}
      error={error}
      onRecargar={recargar}
    >
      <Link
        href="/inventario/equipos"
        className="inline-flex items-center gap-1 text-sm text-primary underline-offset-4 hover:underline"
      >
        <ArrowLeft className="h-4 w-4" />
        Todos los equipos
      </Link>

      {instrumentos && !equipo && !error && (
        <p className="text-sm text-muted-foreground">
          {movimientos && movimientos.length > 0
            ? "Este equipo ya no está en el inventario: su alta fue anulada. Abajo queda su historia."
            : "No hay ningún equipo con ese número."}
        </p>
      )}

      {equipo && (
        <div className="grid gap-4 lg:grid-cols-2">
          <section className="rounded-lg border bg-white px-4 py-3 shadow-sm">
            <h2 className="mb-2 font-semibold text-primary">{nombre}</h2>
            <dl className="divide-y">
              <Dato termino="Marca">{equipo.marca}</Dato>
              <Dato termino="Modelo">{equipo.modelo}</Dato>
              <Dato termino="Número de serie">
                <span className="font-mono">{equipo.serie}</span>
              </Dato>
              <Dato termino="Cadencia">
                {equipo.cadencia_seg != null
                  ? `${equipo.cadencia_seg} s entre lecturas`
                  : "Sin cadencia: no se puede instalar"}
              </Dato>
              <Dato termino="Rango operativo">
                {equipo.rango_operativo ?? "—"}
              </Dato>
              <Dato termino="Id en la base">{equipo.instrument_id}</Dato>
            </dl>
          </section>

          <section className="rounded-lg border bg-white px-4 py-3 shadow-sm">
            <h2 className="mb-2 font-semibold text-primary">Dónde está</h2>
            {equipo.station_code && equipo.measurement ? (
              <dl className="divide-y">
                <Dato termino="Cabina">
                  {nombreLugar(
                    {
                      station_code: equipo.station_code,
                      measurement: equipo.measurement,
                    },
                    estaciones,
                  )}
                </Dato>
                <Dato termino="Desde">
                  {equipo.instalado_desde
                    ? formatearBuenosAires(equipo.instalado_desde)
                    : "—"}
                </Dato>
              </dl>
            ) : (
              <p className="py-1.5 text-sm">
                <Badge variant="outline">Fuera de cabina</Badge>{" "}
                <span className="text-muted-foreground">
                  Dado de alta y sin instalar, o retirado.
                </span>
              </p>
            )}
            {puedeEditar && catalogo && (
              <div className="mt-3">
                <RegistrarMovimiento
                  instrumento={equipo}
                  catalogo={catalogo}
                  onRegistrado={recargar}
                />
              </div>
            )}
          </section>
        </div>
      )}

      {movimientos && movimientos.length > 0 && (
        <section className="space-y-2">
          <h2 className="text-lg font-semibold">Historia</h2>
          <TablaMovimientos
            movimientos={movimientos}
            estaciones={estaciones}
            puedeEditar={puedeEditar}
            conEquipo={false}
            onAnulado={recargar}
          />
        </section>
      )}
    </MarcoInventario>
  );
}
