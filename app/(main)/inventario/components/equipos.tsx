"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { CatalogoInventario } from "@/lib/inventario/models";
import {
  type EstadoEquipo,
  filtrarInstrumentos,
  formatearBuenosAires,
  nombreLugar,
} from "@/lib/inventario/presentacion";
import { Buscador, FilaFiltros, Selector, TODAS } from "./filtros";
import MarcoInventario from "./marco";
import RegistrarMovimiento from "./registrar-movimiento";
import { useInventario } from "./use-inventario";

const ESTADOS: { valor: EstadoEquipo; texto: string }[] = [
  { valor: "todos", texto: "Todos" },
  { valor: "instalados", texto: "Instalados" },
  { valor: "sin_instalar", texto: "Fuera de cabina" },
];

/** Todos los equipos en una tabla, con filtros. Cada uno lleva a su ficha. */
export default function Equipos({
  catalogo,
  puedeEditar,
}: {
  catalogo: CatalogoInventario | null;
  puedeEditar: boolean;
}) {
  const { instrumentos, error, cargando, recargar } = useInventario();
  const [texto, setTexto] = useState("");
  const [estado, setEstado] = useState<EstadoEquipo>("todos");
  const [estacion, setEstacion] = useState(TODAS);
  const [modelo, setModelo] = useState(TODAS);

  const estaciones = catalogo?.estaciones ?? [];
  // Solo los modelos que tienen algún equipo: el catálogo entero sería ruido.
  const modelos = useMemo(
    () =>
      [...new Set((instrumentos ?? []).map((i) => `${i.marca}|${i.modelo}`))]
        .sort()
        .map((m) => ({ valor: m, texto: m.replace("|", " ") })),
    [instrumentos],
  );
  const visibles = useMemo(
    () =>
      filtrarInstrumentos(instrumentos ?? [], {
        texto,
        estado,
        estacion: estacion === TODAS ? null : estacion,
        modelo: modelo === TODAS ? null : modelo,
      }),
    [instrumentos, texto, estado, estacion, modelo],
  );

  return (
    <MarcoInventario
      titulo="Equipos"
      descripcion="Todos los equipos del inventario, instalados o no. La ficha de cada uno tiene sus datos y su historia."
      catalogo={catalogo}
      puedeEditar={puedeEditar}
      cargando={cargando}
      error={error}
      onRecargar={recargar}
    >
      <FilaFiltros>
        <Buscador id="equipos-buscar" valor={texto} onCambio={setTexto} />
        <Selector
          id="equipos-estado"
          etiqueta="Estado"
          valor={estado}
          onCambio={(v) => setEstado(v as EstadoEquipo)}
          opciones={ESTADOS}
          todas={null}
          ancho="w-40"
        />
        <Selector
          id="equipos-estacion"
          etiqueta="Estación"
          valor={estacion}
          onCambio={setEstacion}
          opciones={estaciones.map((e) => ({
            valor: e.station_code,
            texto: e.station_name,
          }))}
        />
        <Selector
          id="equipos-modelo"
          etiqueta="Marca y modelo"
          valor={modelo}
          onCambio={setModelo}
          opciones={modelos}
          todas="Todos"
          ancho="w-56"
        />
      </FilaFiltros>

      {instrumentos && (
        <p className="text-sm text-muted-foreground">
          {visibles.length === instrumentos.length
            ? `${instrumentos.length} equipos.`
            : `${visibles.length} de ${instrumentos.length} equipos.`}
        </p>
      )}
      {visibles.length > 0 && (
        <div className="overflow-x-auto rounded-md border bg-white">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Marca y modelo</TableHead>
                <TableHead>Número de serie</TableHead>
                <TableHead>Dónde está</TableHead>
                <TableHead>Desde</TableHead>
                <TableHead className="text-right">Cadencia</TableHead>
                <TableHead className="text-right">Rango</TableHead>
                {puedeEditar && <TableHead />}
              </TableRow>
            </TableHeader>
            <TableBody>
              {visibles.map((i) => (
                <TableRow key={i.instrument_id}>
                  <TableCell className="whitespace-nowrap">
                    <Link
                      href={`/inventario/equipos/${i.instrument_id}`}
                      className="text-primary underline-offset-4 hover:underline"
                    >
                      {i.marca} {i.modelo}
                    </Link>
                  </TableCell>
                  <TableCell className="whitespace-nowrap font-mono text-xs">
                    {i.serie}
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
                      <Badge variant="outline">Fuera de cabina</Badge>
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
                  {puedeEditar && (
                    <TableCell className="text-right">
                      {catalogo && (
                        <RegistrarMovimiento
                          instrumento={i}
                          catalogo={catalogo}
                          onRegistrado={recargar}
                        />
                      )}
                    </TableCell>
                  )}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
      {instrumentos && visibles.length === 0 && !error && (
        <p className="text-sm text-muted-foreground">
          No hay equipos con estos filtros.
        </p>
      )}
    </MarcoInventario>
  );
}
