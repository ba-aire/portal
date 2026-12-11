"use client";

import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  type CatalogoInventario,
  ESTADO_BAJA,
  type Periodo,
} from "@/lib/inventario/models";
import {
  dondeDesde,
  dondeEsta,
  formatearBuenosAires,
  nombreAparato,
} from "@/lib/inventario/presentacion";
import { BadgeEstado } from "./badge-estado";
import CambiarEstado from "./cambiar-estado";
import DarDeBaja from "./dar-de-baja";
import MarcoInventario from "./marco";
import RegistrarMovimiento from "./registrar-movimiento";
import TablaMovimientos from "./tabla-movimientos";
import { useInventario } from "./use-inventario";

const fecha = (iso: string | null) => (iso ? formatearBuenosAires(iso) : "—");

function Dato({ termino, children }: { termino: string; children: ReactNode }) {
  return (
    <div className="grid grid-cols-[9rem_1fr] gap-2 py-1.5 text-sm">
      <dt className="text-muted-foreground">{termino}</dt>
      <dd>{children}</dd>
    </div>
  );
}

/** Un período de una historia (ubicaciones o estados), del más nuevo al más viejo. */
function TablaPeriodos<T extends Periodo>({
  titulo,
  columna,
  periodos,
  valor,
}: {
  titulo: string;
  columna: string;
  periodos: T[];
  valor: (p: T) => ReactNode;
}) {
  return (
    <section className="rounded-lg border bg-white px-4 py-3 shadow-sm">
      <h3 className="mb-2 font-semibold text-primary">{titulo}</h3>
      {periodos.length === 0 ? (
        <p className="py-1.5 text-sm text-muted-foreground">
          Nada registrado todavía.
        </p>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{columna}</TableHead>
              <TableHead>Desde</TableHead>
              <TableHead>Hasta</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {periodos.map((p) => (
              <TableRow key={p.desde}>
                <TableCell>{valor(p)}</TableCell>
                <TableCell className="whitespace-nowrap">
                  {formatearBuenosAires(p.desde)}
                </TableCell>
                <TableCell className="whitespace-nowrap">
                  {p.hasta ? formatearBuenosAires(p.hasta) : "Vigente"}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </section>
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
  const { instrumentos, movimientos, historia, error, cargando, recargar } =
    useInventario({ instrument_id: id });
  const equipo = instrumentos?.find((i) => i.instrument_id === id) ?? null;
  const nombres = catalogo ?? {};
  const deBaja = equipo?.estado === ESTADO_BAJA;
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
              <Dato termino="Clase">
                {catalogo?.clases.find((c) => c.clase === equipo.clase)
                  ?.nombre ?? equipo.clase}
                {!equipo.mide && (
                  <span className="text-muted-foreground">
                    {" "}
                    · no mide: no se instala en un puesto
                  </span>
                )}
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
            <h2 className="mb-2 font-semibold text-primary">
              Dónde está y en qué estado
            </h2>
            <dl className="divide-y">
              <Dato termino="Dónde está">
                {dondeEsta(equipo, nombres) ??
                  (deBaja ? (
                    "Fuera del inventario"
                  ) : (
                    <Badge variant="outline">Sin ubicar</Badge>
                  ))}
              </Dato>
              <Dato termino="Desde">{fecha(dondeDesde(equipo))}</Dato>
              <Dato termino="Estado">
                <BadgeEstado estado={equipo.estado} catalogo={catalogo} />
              </Dato>
              <Dato termino="Desde">{fecha(equipo.estado_desde)}</Dato>
            </dl>
            {deBaja && (
              <p className="mt-2 text-sm text-muted-foreground">
                Dado de baja: no admite movimientos. Si fue un error, se anula
                la baja desde la historia.
              </p>
            )}
            {!deBaja && !equipo.sitio_code && (
              <p className="mt-2 text-sm text-muted-foreground">
                Sin ubicar: se dio de alta o se retiró sin decir a dónde fue.
                «Trasladar» registra dónde está.
              </p>
            )}
            {puedeEditar && catalogo && !deBaja && (
              <div className="mt-3 flex flex-wrap gap-2">
                <RegistrarMovimiento
                  instrumento={equipo}
                  catalogo={catalogo}
                  onRegistrado={recargar}
                />
                <CambiarEstado
                  instrumento={equipo}
                  catalogo={catalogo}
                  onRegistrado={recargar}
                />
                <DarDeBaja instrumento={equipo} onRegistrado={recargar} />
              </div>
            )}
          </section>
        </div>
      )}

      {historia && equipo && (
        <div className="grid gap-4 lg:grid-cols-2">
          <TablaPeriodos
            titulo="Por dónde pasó"
            columna="Sitio"
            periodos={historia.ubicaciones}
            valor={(p) => p.sitio_nombre}
          />
          <TablaPeriodos
            titulo="Sus estados"
            columna="Estado"
            periodos={historia.estados}
            valor={(p) => p.estado_nombre}
          />
        </div>
      )}

      {movimientos && movimientos.length > 0 && (
        <section className="space-y-2">
          <h2 className="text-lg font-semibold">Historia</h2>
          <TablaMovimientos
            movimientos={movimientos}
            nombres={nombres}
            puedeEditar={puedeEditar}
            conEquipo={false}
            onAnulado={recargar}
          />
        </section>
      )}
    </MarcoInventario>
  );
}
