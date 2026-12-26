"use client";

import { Wrench } from "lucide-react";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { ESTADO_BAJA, type Movimiento } from "@/lib/inventario/models";
import {
  detalleMovimiento,
  ETIQUETA_PROCEDENCIA,
  ETIQUETA_TIPO,
  formatearBuenosAires,
  type Nombres,
  nombreAparato,
  type TrasMovimiento,
} from "@/lib/inventario/presentacion";
import type { Mantenimiento } from "@/lib/mantenimiento/models";
import {
  dondeSeHizo,
  estadoDe,
  historiaDelEquipo,
  textoDuracion,
} from "@/lib/mantenimiento/presentacion";
import { cn } from "@/lib/utils";
import { BadgeMantenimiento } from "../../mantenimiento/components/badge-mantenimiento";
import AnularMovimiento from "./anular-movimiento";

const DESTACADO = "font-medium text-primary";
const ARRASTRADO = "text-muted-foreground";

/**
 * Dónde quedó y en qué estado, después de un movimiento. Sin entrada (una
 * anulación o un movimiento anulado): no cambió nada, va una raya.
 */
function CeldasRecorrido({ tras }: { tras: TrasMovimiento | undefined }) {
  if (!tras) {
    return (
      <>
        <TableCell>—</TableCell>
        <TableCell>—</TableCell>
      </>
    );
  }
  return (
    <>
      <TableCell
        className={cn(
          "whitespace-nowrap",
          tras.cambiaSitio ? DESTACADO : ARRASTRADO,
        )}
      >
        {tras.sitio ?? (tras.estadoCodigo === ESTADO_BAJA ? "—" : "Sin ubicar")}
      </TableCell>
      <TableCell
        className={cn(
          "whitespace-nowrap",
          tras.cambiaEstado ? DESTACADO : ARRASTRADO,
        )}
      >
        {tras.estado ?? "Sin estado"}
      </TableCell>
    </>
  );
}

/**
 * Un mantenimiento en la historia del equipo (data V34): su tipo y su estado,
 * dónde se hizo y cuánto duró, con el link a su ficha, donde se cierra, se
 * reabre o se anula. No tiene botón de anular acá: no es un movimiento.
 */
function FilaMantenimiento({
  m,
  conEquipo,
  recorrido,
  puedeEditar,
}: {
  m: Mantenimiento;
  conEquipo: boolean;
  recorrido: boolean;
  puedeEditar: boolean;
}) {
  const ficha = `/mantenimiento/registro/${m.mantenimiento_id}`;
  return (
    <TableRow
      className={cn("bg-primary/[0.025]", m.anulado && "text-muted-foreground")}
    >
      <TableCell className="text-xs text-muted-foreground tabular-nums">
        <Wrench className="inline h-3.5 w-3.5" aria-label="Mantenimiento" />
      </TableCell>
      <TableCell className="whitespace-nowrap">
        {formatearBuenosAires(m.inicio)}
      </TableCell>
      <TableCell>
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <Link
            href={ficha}
            className="whitespace-nowrap font-medium text-primary underline-offset-4 hover:underline"
          >
            {m.tipo_nombre} #{m.mantenimiento_id}
          </Link>
          <BadgeMantenimiento estado={estadoDe(m)} />
        </div>
        {recorrido && (
          <div className="text-xs text-muted-foreground">
            {[
              dondeSeHizo(m),
              m.anulado ? null : textoDuracion(m),
              m.repuestos.length > 0
                ? `${m.repuestos.length} ${m.repuestos.length === 1 ? "repuesto" : "repuestos"}`
                : null,
            ]
              .filter(Boolean)
              .join(" · ")}
          </div>
        )}
      </TableCell>
      {conEquipo && <TableCell />}
      {recorrido ? (
        <>
          <TableCell className={ARRASTRADO}>—</TableCell>
          <TableCell className={ARRASTRADO}>—</TableCell>
        </>
      ) : (
        <TableCell>{dondeSeHizo(m)}</TableCell>
      )}
      <TableCell className="max-w-xs whitespace-pre-wrap">
        {m.descripcion}
        {m.trabajo && (
          <div className="text-xs text-muted-foreground">
            Se hizo: {m.trabajo}
          </div>
        )}
      </TableCell>
      <TableCell className="whitespace-nowrap text-xs text-muted-foreground">
        {formatearBuenosAires(m.registrado_en)}
        <br />
        <span className="text-foreground">{m.registrado_por}</span>
      </TableCell>
      {puedeEditar && <TableCell />}
    </TableRow>
  );
}

/**
 * El log, del más nuevo al más viejo. Una anulación es su propia fila; la
 * anulada queda en gris con su marca. `conEquipo` agrega la columna del equipo
 * (en la ficha sobra: es siempre el mismo). Con `recorrido` (la ficha), cada
 * movimiento dice además dónde quedó el equipo y en qué estado: así la misma
 * tabla es el recorrido y la bitácora. Lo que cambió en esa fila va
 * destacado; lo que se arrastra de antes, en gris. Con `mantenimientos` (la
 * ficha, data V34), los mantenimientos del equipo van en la misma historia:
 * cada uno arriba de la salida que lo abrió, o donde cae su inicio.
 */
export default function TablaMovimientos({
  movimientos,
  nombres,
  puedeEditar,
  conEquipo = true,
  recorrido,
  mantenimientos,
  onAnulado,
}: {
  movimientos: Movimiento[];
  /** Los nombres de cabinas, sitios y estados: el catálogo, o lo que haya. */
  nombres: Nombres;
  puedeEditar: boolean;
  conEquipo?: boolean;
  recorrido?: Map<number, TrasMovimiento>;
  mantenimientos?: Mantenimiento[];
  onAnulado: () => void;
}) {
  const historia = historiaDelEquipo(movimientos, mantenimientos ?? []);
  return (
    <div className="overflow-x-auto rounded-lg border border-border bg-white shadow-sm">
      <Table>
        <TableHeader className="bg-white">
          <TableRow className="hover:bg-transparent">
            <TableHead>#</TableHead>
            <TableHead>Fecha y hora</TableHead>
            <TableHead>Movimiento</TableHead>
            {conEquipo && <TableHead>Equipo</TableHead>}
            {recorrido ? (
              <>
                <TableHead>Dónde quedó</TableHead>
                <TableHead>Estado</TableHead>
              </>
            ) : (
              <TableHead>Detalle</TableHead>
            )}
            <TableHead>Motivo</TableHead>
            <TableHead>Registrado</TableHead>
            {puedeEditar && <TableHead />}
          </TableRow>
        </TableHeader>
        <TableBody>
          {historia.map((e) =>
            e.tipo === "mantenimiento" ? (
              <FilaMantenimiento
                key={`m${e.mantenimiento.mantenimiento_id}`}
                m={e.mantenimiento}
                conEquipo={conEquipo}
                recorrido={recorrido !== undefined}
                puedeEditar={puedeEditar}
              />
            ) : (
              <FilaMovimiento
                key={e.movimiento.movimiento_id}
                m={e.movimiento}
                nombres={nombres}
                puedeEditar={puedeEditar}
                conEquipo={conEquipo}
                recorrido={recorrido}
                onAnulado={onAnulado}
              />
            ),
          )}
        </TableBody>
      </Table>
    </div>
  );
}

function FilaMovimiento({
  m,
  nombres,
  puedeEditar,
  conEquipo,
  recorrido,
  onAnulado,
}: {
  m: Movimiento;
  nombres: Nombres;
  puedeEditar: boolean;
  conEquipo: boolean;
  recorrido?: Map<number, TrasMovimiento>;
  onAnulado: () => void;
}) {
  return (
    <TableRow
      key={m.movimiento_id}
      className={
        m.anulado || m.tipo === "anulacion"
          ? "text-muted-foreground"
          : undefined
      }
    >
      <TableCell className="text-xs text-muted-foreground tabular-nums">
        {m.movimiento_id}
      </TableCell>
      <TableCell className="whitespace-nowrap">
        {m.instante ? formatearBuenosAires(m.instante) : "—"}
      </TableCell>
      <TableCell>
        <div className="whitespace-nowrap font-medium text-primary">
          {ETIQUETA_TIPO[m.tipo]}
          {m.anulado && (
            <Badge variant="outline" className="ml-2">
              Anulado
            </Badge>
          )}
        </div>
        {recorrido && (
          <div className="text-xs text-muted-foreground">
            {detalleMovimiento(m, nombres)}
          </div>
        )}
      </TableCell>
      {conEquipo && (
        <TableCell className="whitespace-nowrap">
          <Link
            href={`/inventario/equipos/${m.instrument_id}`}
            className="text-primary underline-offset-4 hover:underline"
          >
            {nombreAparato(m)}
          </Link>
        </TableCell>
      )}
      {recorrido ? (
        <CeldasRecorrido tras={recorrido.get(m.movimiento_id)} />
      ) : (
        <TableCell>{detalleMovimiento(m, nombres)}</TableCell>
      )}
      <TableCell className="max-w-xs whitespace-pre-wrap">{m.motivo}</TableCell>
      <TableCell className="whitespace-nowrap text-xs text-muted-foreground">
        {formatearBuenosAires(m.registrado_en)}
        <br />
        <span className="text-foreground">{m.registrado_por}</span>
        {m.procedencia !== "portal" && (
          <Badge variant="secondary" className="ml-2">
            {ETIQUETA_PROCEDENCIA[m.procedencia]}
          </Badge>
        )}
      </TableCell>
      {puedeEditar && (
        <TableCell>
          {m.anulable && (
            <AnularMovimiento movimiento={m} onAnulado={onAnulado} />
          )}
        </TableCell>
      )}
    </TableRow>
  );
}
