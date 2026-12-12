"use client";

import {
  Activity,
  ArrowLeft,
  HardDrive,
  History,
  Info,
  type LucideIcon,
  MapPin,
  Route,
} from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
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
} from "@/lib/inventario/presentacion";
import { BadgeEstado } from "./badge-estado";
import CambiarEstado from "./cambiar-estado";
import DarDeBaja from "./dar-de-baja";
import MarcoInventario from "./marco";
import RegistrarMovimiento from "./registrar-movimiento";
import TablaMovimientos from "./tabla-movimientos";
import { useInventario } from "./use-inventario";

/**
 * Una tarjeta de la ficha: título con su ícono sobre una línea suave, y el
 * contenido debajo. Los bordes llevan `border-border`: sin color explícito,
 * Tailwind v4 los pinta del color del texto.
 */
function Tarjeta({
  titulo,
  icono: Icono,
  children,
}: {
  titulo: string;
  icono: LucideIcon;
  children: ReactNode;
}) {
  return (
    <section className="rounded-lg border border-border bg-white shadow-sm">
      <h2 className="flex items-center gap-2 border-b border-border px-4 py-2.5 text-sm font-semibold text-primary">
        <Icono className="h-4 w-4 text-primary/60" aria-hidden />
        {titulo}
      </h2>
      <div className="px-4 py-2">{children}</div>
    </section>
  );
}

function Dato({ termino, children }: { termino: string; children: ReactNode }) {
  return (
    <div className="grid grid-cols-[9rem_1fr] items-baseline gap-3 py-2 text-sm">
      <dt className="text-muted-foreground">{termino}</dt>
      <dd className="font-medium text-primary">{children}</dd>
    </div>
  );
}

/** Un valor con su fecha de inicio debajo, más chica: «CIFA · O3 / desde …». */
function ConDesde({
  children,
  desde,
}: {
  children: ReactNode;
  desde: string | null;
}) {
  return (
    <div className="space-y-0.5">
      <div>{children}</div>
      {desde && (
        <div className="text-xs font-normal text-muted-foreground">
          desde {formatearBuenosAires(desde)}
        </div>
      )}
    </div>
  );
}

/** Un período de una historia (ubicaciones o estados), del más nuevo al más viejo. */
function TablaPeriodos<T extends Periodo>({
  titulo,
  icono,
  columna,
  periodos,
  valor,
}: {
  titulo: string;
  icono: LucideIcon;
  columna: string;
  periodos: T[];
  valor: (p: T) => ReactNode;
}) {
  return (
    <Tarjeta titulo={titulo} icono={icono}>
      {periodos.length === 0 ? (
        <p className="py-1.5 text-sm text-muted-foreground">
          Nada registrado todavía.
        </p>
      ) : (
        <Table>
          <TableHeader className="bg-white">
            <TableRow className="hover:bg-transparent">
              <TableHead>{columna}</TableHead>
              <TableHead>Desde</TableHead>
              <TableHead>Hasta</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {periodos.map((p) => (
              <TableRow key={p.desde}>
                <TableCell className="font-medium text-primary">
                  {valor(p)}
                </TableCell>
                <TableCell className="whitespace-nowrap">
                  {formatearBuenosAires(p.desde)}
                </TableCell>
                <TableCell className="whitespace-nowrap">
                  {p.hasta ? (
                    formatearBuenosAires(p.hasta)
                  ) : (
                    <Badge
                      variant="outline"
                      className="border-secondary bg-secondary/25 text-primary"
                    >
                      Vigente
                    </Badge>
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </Tarjeta>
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
  const nombreClase = equipo
    ? (catalogo?.clases.find((c) => c.clase === equipo.clase)?.nombre ??
      equipo.clase)
    : "";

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
      <div>
        <Button variant="outline" size="sm" asChild>
          <Link href="/inventario/equipos">
            <ArrowLeft />
            Todos los equipos
          </Link>
        </Button>
      </div>

      {instrumentos && !equipo && !error && (
        <p className="text-sm text-muted-foreground">
          {movimientos && movimientos.length > 0
            ? "Este equipo ya no está en el inventario: su alta fue anulada. Abajo queda su historia."
            : "No hay ningún equipo con ese número."}
        </p>
      )}

      {equipo && (
        // La identidad del equipo, arriba y grande: es lo primero que se busca.
        <section className="flex flex-wrap items-center gap-4 rounded-lg border border-border bg-white px-4 py-3 shadow-sm">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-md bg-primary text-primary-foreground">
            <HardDrive className="h-5 w-5" aria-hidden />
          </div>
          <div className="min-w-48 flex-1">
            <h2 className="text-lg font-semibold leading-tight text-primary">
              {equipo.marca} {equipo.modelo}
            </h2>
            <p className="text-sm text-muted-foreground">
              N.º de serie{" "}
              <span className="font-mono text-primary">{equipo.serie}</span>
              {" · "}
              {nombreClase}
            </p>
          </div>
          <BadgeEstado estado={equipo.estado} catalogo={catalogo} />
        </section>
      )}

      {equipo && (
        <div className="grid gap-4 lg:grid-cols-2">
          <Tarjeta titulo="Dónde está y en qué estado" icono={MapPin}>
            <dl className="divide-y divide-border">
              <Dato termino="Dónde está">
                <ConDesde desde={dondeDesde(equipo)}>
                  {dondeEsta(equipo, nombres) ??
                    (deBaja ? (
                      "Fuera del inventario"
                    ) : (
                      <Badge variant="outline">Sin ubicar</Badge>
                    ))}
                </ConDesde>
              </Dato>
              <Dato termino="Estado">
                <ConDesde desde={equipo.estado_desde}>
                  <BadgeEstado estado={equipo.estado} catalogo={catalogo} />
                </ConDesde>
              </Dato>
            </dl>
            {deBaja && (
              <p className="mt-1 text-sm text-muted-foreground">
                Dado de baja: no admite movimientos. Si fue un error, se anula
                la baja desde la historia.
              </p>
            )}
            {!deBaja && !equipo.sitio_code && (
              <p className="mt-1 text-sm text-muted-foreground">
                Sin ubicar: se dio de alta o se retiró sin decir a dónde fue.
                «Trasladar» registra dónde está.
              </p>
            )}
            {puedeEditar && catalogo && !deBaja && (
              <div className="mt-2 flex flex-wrap gap-2 border-t border-border pt-3 pb-1">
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
          </Tarjeta>

          <Tarjeta titulo="Datos del equipo" icono={Info}>
            <dl className="divide-y divide-border">
              <Dato termino="Marca">{equipo.marca}</Dato>
              <Dato termino="Modelo">{equipo.modelo}</Dato>
              <Dato termino="Número de serie">
                <span className="font-mono">{equipo.serie}</span>
              </Dato>
              <Dato termino="Clase">
                {nombreClase}
                {!equipo.mide && (
                  <span className="font-normal text-muted-foreground">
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
              <Dato termino="Id en la base">
                <span className="font-normal text-muted-foreground">
                  {equipo.instrument_id}
                </span>
              </Dato>
            </dl>
          </Tarjeta>
        </div>
      )}

      {historia && equipo && (
        <div className="grid gap-4 lg:grid-cols-2">
          <TablaPeriodos
            titulo="Por dónde pasó"
            icono={Route}
            columna="Sitio"
            periodos={historia.ubicaciones}
            valor={(p) => p.sitio_nombre}
          />
          <TablaPeriodos
            titulo="Sus estados"
            icono={Activity}
            columna="Estado"
            periodos={historia.estados}
            valor={(p) => p.estado_nombre}
          />
        </div>
      )}

      {movimientos && movimientos.length > 0 && (
        <section className="space-y-2">
          <h2 className="flex items-center gap-2 text-base font-semibold text-primary">
            <History className="h-4 w-4 text-primary/60" aria-hidden />
            Historia
          </h2>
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
