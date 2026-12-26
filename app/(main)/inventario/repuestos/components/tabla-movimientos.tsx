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
import {
  ETIQUETA_PROCEDENCIA,
  formatearBuenosAires,
} from "@/lib/inventario/presentacion";
import type { MovimientoStock } from "@/lib/inventario/repuestos/models";
import {
  detalleMovimientoStock,
  ETIQUETA_TIPO_STOCK,
  efectoMovimientoStock,
  formatearCantidad,
} from "@/lib/inventario/repuestos/presentacion";
import { cn } from "@/lib/utils";
import AnularMovimientoStock from "./anular-movimiento";

/**
 * El libro de un repuesto, del más nuevo al más viejo. «Efecto» dice cuánto
 * entró (+) o salió (−) de cada sitio. Una anulación es su propia fila; la
 * anulada queda en gris con su marca.
 */
export default function TablaMovimientosStock({
  movimientos,
  unidad,
  puedeEditar,
  onAnulado,
}: {
  movimientos: MovimientoStock[];
  unidad: string;
  puedeEditar: boolean;
  onAnulado: () => void;
}) {
  return (
    <div className="overflow-x-auto rounded-lg border border-border bg-white shadow-sm">
      <Table>
        <TableHeader className="bg-white">
          <TableRow className="hover:bg-transparent">
            <TableHead>#</TableHead>
            <TableHead>Fecha y hora</TableHead>
            <TableHead>Movimiento</TableHead>
            <TableHead>Efecto</TableHead>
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
                  {ETIQUETA_TIPO_STOCK[m.tipo]}
                  {m.anulado && (
                    <Badge variant="outline" className="ml-2">
                      Anulado
                    </Badge>
                  )}
                </div>
                <div className="text-xs text-muted-foreground">
                  {detalleMovimientoStock(m, unidad)}
                </div>
                {m.mantenimiento_id !== null && (
                  <Link
                    href={`/mantenimiento/registro/${m.mantenimiento_id}`}
                    className="text-xs text-primary underline-offset-4 hover:underline"
                  >
                    Del mantenimiento #{m.mantenimiento_id}
                  </Link>
                )}
              </TableCell>
              <TableCell className="whitespace-nowrap tabular-nums">
                {efectoMovimientoStock(m).map((e) => (
                  <div
                    key={e.sitio}
                    className={cn(
                      e.delta > 0 ? "text-emerald-800" : "text-red-800",
                    )}
                  >
                    {e.delta > 0 ? "+" : "−"}
                    {formatearCantidad(Math.abs(e.delta))}{" "}
                    <span className="text-muted-foreground">{e.sitio}</span>
                  </div>
                ))}
              </TableCell>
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
                    <AnularMovimientoStock
                      movimiento={m}
                      unidad={unidad}
                      onAnulado={onAnulado}
                    />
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
