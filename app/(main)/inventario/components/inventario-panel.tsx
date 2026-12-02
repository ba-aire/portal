"use client";

import { AlertCircle, History, Loader2, RefreshCw, X } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { PageHeader } from "@/components/page-header";
import SonnerToaster from "@/components/sonner-toaster";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { withBasePath } from "@/lib/base-path";
import type {
  CatalogoInventario,
  Instrumento,
  Movimiento,
} from "@/lib/inventario/models";
import {
  detalleMovimiento,
  ETIQUETA_PROCEDENCIA,
  ETIQUETA_TIPO,
  formatearBuenosAires,
  nombreAparato,
  nombreLugar,
} from "@/lib/inventario/presentacion";
import AnularMovimiento from "./anular-movimiento";
import NuevoInstrumento from "./nuevo-instrumento";
import RegistrarMovimiento from "./registrar-movimiento";

const TODAS = "__todas__";

async function leer<T>(url: string): Promise<T> {
  const res = await fetch(withBasePath(url));
  const cuerpo = await res.json().catch(() => null);
  if (!res.ok) throw new Error(cuerpo?.error ?? "Error al leer el inventario");
  return cuerpo as T;
}

export default function InventarioPanel({
  catalogo,
  puedeEditar,
}: {
  catalogo: CatalogoInventario | null;
  puedeEditar: boolean;
}) {
  const [instrumentos, setInstrumentos] = useState<Instrumento[] | null>(null);
  const [movimientos, setMovimientos] = useState<Movimiento[] | null>(null);
  const [estacion, setEstacion] = useState(TODAS);
  const [aparato, setAparato] = useState<Instrumento | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [cargando, setCargando] = useState(true);

  const cargar = useCallback(async () => {
    setCargando(true);
    const q = new URLSearchParams();
    if (aparato) q.set("instrument_id", String(aparato.instrument_id));
    if (estacion !== TODAS) q.set("station_code", estacion);
    try {
      const [i, m] = await Promise.all([
        leer<Instrumento[]>("/api/inventario/instrumentos"),
        leer<Movimiento[]>(`/api/inventario/movimientos?${q}`),
      ]);
      setInstrumentos(i);
      setMovimientos(m);
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Error inesperado");
    } finally {
      setCargando(false);
    }
  }, [aparato, estacion]);

  useEffect(() => {
    cargar();
  }, [cargar]);

  const estaciones = catalogo?.estaciones ?? [];
  const visibles =
    instrumentos?.filter(
      (i) => estacion === TODAS || i.station_code === estacion,
    ) ?? [];

  return (
    <div className="space-y-6 p-4 md:p-6">
      <SonnerToaster />
      <div className="flex flex-wrap items-start justify-between gap-4">
        <PageHeader
          title="Inventario"
          description="Qué instrumento estuvo en cada cabina y desde cuándo: de acá sale a qué aparato se atribuye cada minuto medido. Un movimiento registrado con fecha pasada se recalcula solo en la próxima corrida del pipeline (cada 5 minutos). Las horas son de Buenos Aires."
        />
        {puedeEditar && catalogo && (
          <NuevoInstrumento catalogo={catalogo} onRegistrado={cargar} />
        )}
      </div>

      {!catalogo && (
        <p className="flex items-center gap-2 text-sm text-red-600">
          <AlertCircle className="h-4 w-4" />
          No se pudo leer el catálogo de estaciones y modelos.
        </p>
      )}

      <div className="flex flex-wrap items-end gap-4">
        <div className="grid gap-1.5">
          <Label htmlFor="inventario-estacion">Estación</Label>
          <Select value={estacion} onValueChange={setEstacion}>
            <SelectTrigger id="inventario-estacion" className="w-48 bg-white">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={TODAS}>Todas</SelectItem>
              {estaciones.map((e) => (
                <SelectItem key={e.station_code} value={e.station_code}>
                  {e.station_name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <Button variant="outline" onClick={cargar} disabled={cargando}>
          {cargando ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <RefreshCw className="h-4 w-4" />
          )}
          Actualizar
        </Button>
      </div>

      {error && (
        <p className="flex items-center gap-2 text-sm text-red-600">
          <AlertCircle className="h-4 w-4" />
          {error}
        </p>
      )}

      {/* ---- Los aparatos y dónde están hoy ---- */}
      <section className="space-y-2">
        <h2 className="text-lg font-semibold">Instrumentos</h2>
        {instrumentos && visibles.length === 0 && !error && (
          <p className="text-sm text-muted-foreground">
            No hay instrumentos con estos filtros.
          </p>
        )}
        {visibles.length > 0 && (
          <div className="rounded-md border bg-white">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Instrumento</TableHead>
                  <TableHead>Dónde está</TableHead>
                  <TableHead>Desde</TableHead>
                  <TableHead className="text-right">Cadencia</TableHead>
                  <TableHead className="text-right">Rango</TableHead>
                  <TableHead />
                </TableRow>
              </TableHeader>
              <TableBody>
                {visibles.map((i) => (
                  <TableRow key={i.instrument_id}>
                    <TableCell className="whitespace-nowrap">
                      {nombreAparato(i)}
                    </TableCell>
                    <TableCell>
                      {i.station_code && i.measurement ? (
                        nombreLugar(
                          {
                            station_code: i.station_code,
                            measurement: i.measurement,
                          },
                          estaciones,
                        )
                      ) : (
                        <Badge variant="outline">Sin instalar</Badge>
                      )}
                    </TableCell>
                    <TableCell className="whitespace-nowrap">
                      {i.instalado_desde
                        ? formatearBuenosAires(i.instalado_desde)
                        : ""}
                    </TableCell>
                    <TableCell className="text-right">
                      {i.cadencia_seg != null ? `${i.cadencia_seg} s` : "—"}
                    </TableCell>
                    <TableCell className="text-right">
                      {i.rango_operativo ?? "—"}
                    </TableCell>
                    <TableCell className="whitespace-nowrap text-right">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setAparato(i)}
                        title="Ver los movimientos de este instrumento"
                      >
                        <History className="h-4 w-4" />
                        Historial
                      </Button>
                      {puedeEditar && catalogo && (
                        <RegistrarMovimiento
                          instrumento={i}
                          catalogo={catalogo}
                          onRegistrado={cargar}
                        />
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </section>

      {/* ---- El log ---- */}
      <section className="space-y-2">
        <div className="flex flex-wrap items-center gap-3">
          <h2 className="text-lg font-semibold">Movimientos</h2>
          {aparato && (
            <Badge variant="secondary" className="gap-1">
              {nombreAparato(aparato)}
              <button
                type="button"
                onClick={() => setAparato(null)}
                aria-label="Ver los movimientos de todos los instrumentos"
              >
                <X className="h-3 w-3" />
              </button>
            </Badge>
          )}
        </div>
        <p className="text-sm text-muted-foreground">
          Solo se puede anular el último movimiento de cada instrumento. Para
          corregir uno anterior, se anulan los posteriores y se vuelven a
          registrar.
        </p>
        {movimientos && movimientos.length === 0 && !error && (
          <p className="text-sm text-muted-foreground">
            No hay movimientos con estos filtros.
          </p>
        )}
        {movimientos && movimientos.length > 0 && (
          <div className="rounded-md border bg-white">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>#</TableHead>
                  <TableHead>Cuándo pasó</TableHead>
                  <TableHead>Movimiento</TableHead>
                  <TableHead>Instrumento</TableHead>
                  <TableHead>Detalle</TableHead>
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
                    <TableCell>{m.movimiento_id}</TableCell>
                    <TableCell className="whitespace-nowrap">
                      {m.instante ? formatearBuenosAires(m.instante) : "—"}
                    </TableCell>
                    <TableCell className="whitespace-nowrap">
                      {ETIQUETA_TIPO[m.tipo]}
                      {m.anulado && (
                        <Badge variant="outline" className="ml-2">
                          Anulado
                        </Badge>
                      )}
                    </TableCell>
                    <TableCell className="whitespace-nowrap">
                      {nombreAparato(m)}
                    </TableCell>
                    <TableCell>{detalleMovimiento(m, estaciones)}</TableCell>
                    <TableCell className="max-w-xs whitespace-pre-wrap">
                      {m.motivo}
                    </TableCell>
                    <TableCell className="whitespace-nowrap text-xs">
                      {formatearBuenosAires(m.registrado_en)}
                      <br />
                      {m.registrado_por}
                      {m.procedencia !== "portal" && (
                        <Badge variant="secondary" className="ml-2">
                          {ETIQUETA_PROCEDENCIA[m.procedencia]}
                        </Badge>
                      )}
                    </TableCell>
                    {puedeEditar && (
                      <TableCell>
                        {m.anulable && (
                          <AnularMovimiento movimiento={m} onAnulado={cargar} />
                        )}
                      </TableCell>
                    )}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </section>
    </div>
  );
}
