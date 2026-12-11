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
  FUERA_DE_CABINA,
  filtrarInstrumentos,
  formatearBuenosAires,
  nombreLugar,
} from "@/lib/inventario/presentacion";
import { Buscador, FilaFiltros, Selector, TODAS } from "./filtros";
import MarcoInventario from "./marco";
import RegistrarMovimiento from "./registrar-movimiento";
import { useInventario } from "./use-inventario";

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
  const [ubicacion, setUbicacion] = useState(TODAS);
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
        ubicacion: ubicacion === TODAS ? null : ubicacion,
        modelo: modelo === TODAS ? null : modelo,
      }),
    [instrumentos, texto, ubicacion, modelo],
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
      llenarAlto
    >
      <FilaFiltros>
        <Buscador id="equipos-buscar" valor={texto} onCambio={setTexto} />
        <Selector
          id="equipos-ubicacion"
          etiqueta="Ubicación"
          valor={ubicacion}
          onCambio={setUbicacion}
          opciones={[
            ...estaciones.map((e) => ({
              valor: e.station_code,
              texto: e.station_name,
            })),
            { valor: FUERA_DE_CABINA, texto: "Fuera de cabina" },
          ]}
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
        // Scrollea la tabla, no la página (el encabezado de la tabla es
        // sticky). Se achica hasta el alto que deja el marco.
        <div className="overflow-x-auto rounded-md border bg-white md:min-h-0 md:overflow-y-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Marca y modelo</TableHead>
                <TableHead>Número de serie</TableHead>
                <TableHead>Ubicación</TableHead>
                <TableHead>Desde</TableHead>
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
