"use client";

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
  nombreEstado,
  type TrasMovimiento,
} from "@/lib/inventario/presentacion";
import { cn } from "@/lib/utils";
import AnularMovimiento from "./anular-movimiento";

const DESTACADO = "font-medium text-primary";
const ARRASTRADO = "text-muted-foreground";

/**
 * Dónde quedó y en qué estado, después de un movimiento. Sin entrada (una
 * anulación o un movimiento anulado): no cambió nada, va una raya.
 */
function CeldasRecorrido({
  tras,
  nombres,
}: {
  tras: TrasMovimiento | undefined;
  nombres: Nombres;
}) {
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
          tras.cambiaLugar ? DESTACADO : ARRASTRADO,
        )}
      >
        {tras.lugar ?? (tras.estado === ESTADO_BAJA ? "—" : "Sin ubicar")}
      </TableCell>
      <TableCell
        className={cn(
          "whitespace-nowrap",
          tras.cambiaEstado ? DESTACADO : ARRASTRADO,
        )}
      >
        {tras.estado ? nombreEstado(tras.estado, nombres) : "Sin estado"}
      </TableCell>
    </>
  );
}

/**
 * El log, del más nuevo al más viejo. Una anulación es su propia fila; la
 * anulada queda en gris con su marca. `conEquipo` agrega la columna del equipo
 * (en la ficha sobra: es siempre el mismo). Con `recorrido` (la ficha), cada
 * movimiento dice además dónde quedó el equipo y en qué estado: así la misma
 * tabla es el recorrido y la bitácora. Lo que cambió en esa fila va
 * destacado; lo que se arrastra de antes, en gris.
 */
export default function TablaMovimientos({
  movimientos,
  nombres,
  puedeEditar,
  conEquipo = true,
  recorrido,
  onAnulado,
}: {
  movimientos: Movimiento[];
  /** Los nombres de cabinas, sitios y estados: el catálogo, o lo que haya. */
  nombres: Nombres;
  puedeEditar: boolean;
  conEquipo?: boolean;
  recorrido?: Map<number, TrasMovimiento>;
  onAnulado: () => void;
}) {
  return (
    <div className="overflow-x-auto rounded-lg border border-border bg-white shadow-sm">
      <Table>
        <TableHeader className="bg-white">
          <TableRow className="hover:bg-transparent">
            <TableHead>#</TableHead>
            <TableHead>Cuándo pasó</TableHead>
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
          {movimientos.map((m) => (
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
                <CeldasRecorrido
                  tras={recorrido.get(m.movimiento_id)}
                  nombres={nombres}
                />
              ) : (
                <TableCell>{detalleMovimiento(m, nombres)}</TableCell>
              )}
              <TableCell className="max-w-xs whitespace-pre-wrap">
                {m.motivo}
              </TableCell>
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
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
