"use client";

import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { MovimientoCilindro } from "@/lib/inventario/cilindros/models";
import {
  cambiosDeEdicion,
  detalleMovimientoCilindro,
  ETIQUETA_TIPO_CILINDRO,
} from "@/lib/inventario/cilindros/presentacion";
import {
  ETIQUETA_PROCEDENCIA,
  formatearBuenosAires,
} from "@/lib/inventario/presentacion";
import AnularMovimientoCilindro from "./anular-movimiento";

/**
 * El log de un cilindro, del más nuevo al más viejo: dónde estuvo y cuándo
 * estuvo conectado. Una anulación es su propia fila; la anulada queda en gris
 * con su marca. Solo el último movimiento vigente se anula. Una edición de
 * los datos (data V33) no tiene fecha y hora, como una anulación: pasó en el
 * log; dice qué dato cambió, de qué a qué, y no se anula.
 */
export default function TablaMovimientosCilindro({
  movimientos,
  puedeEditar,
  onAnulado,
}: {
  movimientos: MovimientoCilindro[];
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
                  {ETIQUETA_TIPO_CILINDRO[m.tipo]}
                  {m.anulado && (
                    <Badge variant="outline" className="ml-2">
                      Anulado
                    </Badge>
                  )}
                </div>
                {m.tipo === "edicion" ? (
                  // Una línea por dato: en una sola, cinco cambios no se leen.
                  <ul className="text-xs text-muted-foreground">
                    {cambiosDeEdicion(m).map((c) => (
                      <li key={c.campo}>
                        {c.campo}: {c.antes} →{" "}
                        <span className="text-foreground">{c.despues}</span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <div className="text-xs text-muted-foreground">
                    {detalleMovimientoCilindro(m)}
                  </div>
                )}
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
                    <AnularMovimientoCilindro
                      movimiento={m}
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
