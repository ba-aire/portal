"use client";

import { FileText } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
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
  type Instrumento,
} from "@/lib/inventario/models";
import {
  dondeDesde,
  filtrarInstrumentos,
  formatearBuenosAires,
  type Nombres,
  SIN_ESTADO,
  SIN_UBICAR,
  sitioDelEquipo,
  sitiosActivos,
  type UsoEquipo,
} from "@/lib/inventario/presentacion";
import { BadgeEstado } from "./badge-estado";
import {
  Buscador,
  FilaFiltros,
  GrupoFiltros,
  Selector,
  TODAS,
} from "./filtros";
import MarcoInventario from "./marco";
import NuevoInstrumento from "./nuevo-instrumento";
import RegistrarMovimiento from "./registrar-movimiento";
import { useInventario } from "./use-inventario";
import { UsoDelEquipo } from "./uso";

const fecha = (iso: string | null) => (iso ? formatearBuenosAires(iso) : "");

/** El sitio, o «Sin ubicar»; uno dado de baja no está en ningún lado. */
function UbicacionCelda({
  instrumento: i,
  nombres,
}: {
  instrumento: Instrumento;
  nombres: Nombres;
}) {
  const sitio = sitioDelEquipo(i, nombres);
  if (sitio) return sitio;
  if (i.estado === ESTADO_BAJA) {
    return <span className="text-muted-foreground">—</span>;
  }
  return <Badge variant="outline">Sin ubicar</Badge>;
}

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
  const [uso, setUso] = useState(TODAS);
  const [estado, setEstado] = useState(TODAS);
  const [clase, setClase] = useState(TODAS);
  const [modelo, setModelo] = useState(TODAS);

  // Solo los modelos que tienen algún equipo: el catálogo entero sería ruido.
  const modelos = useMemo(
    () =>
      [...new Set((instrumentos ?? []).map((i) => `${i.marca}|${i.modelo}`))]
        .sort()
        .map((m) => ({ valor: m, texto: m.replace("|", " ") })),
    [instrumentos],
  );
  const nombreClase = (c: string) =>
    catalogo?.clases.find((x) => x.clase === c)?.nombre ?? c;
  const visibles = useMemo(
    () =>
      filtrarInstrumentos(instrumentos ?? [], {
        texto,
        ubicacion: ubicacion === TODAS ? null : ubicacion,
        uso: uso === TODAS ? null : (uso as UsoEquipo["uso"]),
        estado: estado === TODAS ? null : estado,
        clase: clase === TODAS ? null : clase,
        modelo: modelo === TODAS ? null : modelo,
      }),
    [instrumentos, texto, ubicacion, uso, estado, clase, modelo],
  );

  return (
    <MarcoInventario
      titulo="Equipos"
      descripcion="Todos los equipos del inventario, instalados o no. La ficha de cada uno tiene sus datos y su historia."
      catalogo={catalogo}
      cargando={cargando}
      error={error}
      onRecargar={recargar}
      acciones={
        puedeEditar && catalogo && <NuevoInstrumento catalogo={catalogo} />
      }
      llenarAlto
    >
      <FilaFiltros>
        <GrupoFiltros>
          <Buscador id="equipos-buscar" valor={texto} onCambio={setTexto} />
          <Selector
            id="equipos-clase"
            etiqueta="Clase"
            valor={clase}
            onCambio={setClase}
            opciones={(catalogo?.clases ?? []).map((c) => ({
              valor: c.clase,
              texto: c.nombre,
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
        </GrupoFiltros>
        <GrupoFiltros>
          <Selector
            id="equipos-ubicacion"
            etiqueta="Ubicación"
            valor={ubicacion}
            onCambio={setUbicacion}
            opciones={[
              ...sitiosActivos(catalogo?.sitios ?? []).map((s) => ({
                valor: s.sitio_code,
                texto: s.tipo === "cabina" ? `Cabina ${s.nombre}` : s.nombre,
              })),
              { valor: SIN_UBICAR, texto: "Sin ubicar" },
            ]}
          />
          <Selector
            id="equipos-uso"
            etiqueta="Uso"
            valor={uso}
            onCambio={setUso}
            todas="Todos"
            ancho="w-36"
            opciones={[
              { valor: "midiendo", texto: "Midiendo" },
              { valor: "guardado", texto: "Guardados" },
            ]}
          />
          <Selector
            id="equipos-estado"
            etiqueta="Estado"
            valor={estado}
            onCambio={setEstado}
            todas="Todos"
            opciones={[
              ...(catalogo?.estados ?? []).map((e) => ({
                valor: e.estado,
                texto: e.nombre,
              })),
              { valor: SIN_ESTADO, texto: "Sin estado" },
            ]}
          />
        </GrupoFiltros>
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
        <div className="overflow-x-auto rounded-lg border border-border bg-white shadow-sm md:min-h-0 md:overflow-y-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Marca y modelo</TableHead>
                <TableHead>Número de serie</TableHead>
                <TableHead>Clase</TableHead>
                <TableHead>Ubicación</TableHead>
                <TableHead>Uso</TableHead>
                <TableHead>Desde</TableHead>
                <TableHead>Estado</TableHead>
                {puedeEditar && <TableHead />}
                <TableHead>
                  <span className="sr-only">Ficha</span>
                </TableHead>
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
                  <TableCell className="whitespace-nowrap">
                    {nombreClase(i.clase)}
                  </TableCell>
                  <TableCell className="whitespace-nowrap">
                    <UbicacionCelda instrumento={i} nombres={catalogo ?? {}} />
                  </TableCell>
                  <TableCell>
                    <UsoDelEquipo instrumento={i} />
                  </TableCell>
                  <TableCell className="whitespace-nowrap">
                    {fecha(dondeDesde(i))}
                  </TableCell>
                  <TableCell className="whitespace-nowrap">
                    <BadgeEstado estado={i.estado} catalogo={catalogo} />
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
                  <TableCell className="w-0 pr-3 text-right">
                    <Button variant="outline" size="sm" asChild>
                      <Link
                        href={`/inventario/equipos/${i.instrument_id}`}
                        aria-label={`Ficha de ${i.marca} ${i.modelo} ${i.serie}`}
                      >
                        <FileText />
                        Ficha
                      </Link>
                    </Button>
                  </TableCell>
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
