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
  filtrarInstrumentos,
  type Nombres,
  SIN_ESTADO,
  SIN_UBICAR,
  sitioDelEquipo,
  sitiosActivos,
} from "@/lib/inventario/presentacion";
import { BadgeEstado } from "./badge-estado";
import CambiarEstado from "./cambiar-estado";
import {
  Buscador,
  FilaFiltros,
  GrupoFiltros,
  Selector,
  TODAS,
} from "./filtros";
import MarcoInventario from "./marco";
import NuevoInstrumento from "./nuevo-instrumento";
import { useInventario } from "./use-inventario";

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
  const [estado, setEstado] = useState(TODAS);
  const [clase, setClase] = useState(TODAS);
  const [marca, setMarca] = useState(TODAS);
  const [modelo, setModelo] = useState(TODAS);

  // Solo las marcas y modelos que tienen algún equipo: el catálogo entero
  // sería ruido. Con una marca elegida, solo sus modelos.
  const marcas = useMemo(
    () =>
      [...new Set((instrumentos ?? []).map((i) => i.marca))]
        .sort()
        .map((m) => ({ valor: m, texto: m })),
    [instrumentos],
  );
  const modelos = useMemo(
    () =>
      [
        ...new Set(
          (instrumentos ?? [])
            .filter((i) => marca === TODAS || i.marca === marca)
            .map((i) => `${i.marca}|${i.modelo}`),
        ),
      ]
        .sort((a, b) =>
          a.split("|")[1].localeCompare(b.split("|")[1], "es", {
            numeric: true,
          }),
        )
        .map((m) => {
          const [ma, mo] = m.split("|");
          // Sin marca elegida, el mismo modelo de dos marcas se distingue.
          return { valor: m, texto: marca === TODAS ? `${mo} (${ma})` : mo };
        }),
    [instrumentos, marca],
  );
  const elegirMarca = (m: string) => {
    setMarca(m);
    // Un modelo de otra marca ya no está entre las opciones.
    if (m !== TODAS && modelo !== TODAS && !modelo.startsWith(`${m}|`)) {
      setModelo(TODAS);
    }
  };
  const nombreClase = (c: string) =>
    catalogo?.clases.find((x) => x.clase === c)?.nombre ?? c;
  const visibles = useMemo(
    () =>
      filtrarInstrumentos(instrumentos ?? [], {
        texto,
        ubicacion: ubicacion === TODAS ? null : ubicacion,
        estado: estado === TODAS ? null : estado,
        clase: clase === TODAS ? null : clase,
        marca: marca === TODAS ? null : marca,
        modelo: modelo === TODAS ? null : modelo,
      }),
    [instrumentos, texto, ubicacion, estado, clase, marca, modelo],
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
            id="equipos-marca"
            etiqueta="Marca"
            valor={marca}
            onCambio={elegirMarca}
            opciones={marcas}
            ancho="w-40"
          />
          <Selector
            id="equipos-modelo"
            etiqueta="Modelo"
            valor={modelo}
            onCambio={setModelo}
            opciones={modelos}
            todas="Todos"
            ancho="w-44"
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
            id="equipos-estado"
            etiqueta="Estado"
            valor={estado}
            onCambio={setEstado}
            todas="Todos"
            // Los deducidos (data V32): `operativo` solo queda en la
            // historia, ningún equipo está hoy en ese estado.
            opciones={[
              ...(catalogo?.estados ?? [])
                .filter((e) => e.deducido)
                .map((e) => ({ valor: e.estado, texto: e.nombre })),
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
                <TableHead>Marca</TableHead>
                <TableHead>Modelo</TableHead>
                <TableHead>Número de serie</TableHead>
                <TableHead>Clase</TableHead>
                <TableHead>Ubicación</TableHead>
                <TableHead>Estado</TableHead>
                <TableHead>
                  <span className="sr-only">Ficha</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {visibles.map((i) => (
                <TableRow key={i.instrument_id}>
                  <TableCell className="whitespace-nowrap">{i.marca}</TableCell>
                  <TableCell className="whitespace-nowrap">
                    <Link
                      href={`/inventario/equipos/${i.instrument_id}`}
                      className="text-primary underline-offset-4 hover:underline"
                    >
                      {i.modelo}
                    </Link>
                  </TableCell>
                  <TableCell className="whitespace-nowrap font-mono text-xs">
                    {i.serie}
                  </TableCell>
                  <TableCell className="whitespace-nowrap">
                    {nombreClase(i.clase)}
                  </TableCell>
                  {/* Sin fechas «desde»: la lista queda limpia y la ficha
                      tiene desde cuándo está en cada sitio y en cada estado.
                      El ícono cambia la ubicación y el estado (es la misma
                      acción); a la derecha, así queda alineado entre filas. */}
                  <TableCell className="whitespace-nowrap">
                    <div className="flex items-center justify-between gap-2">
                      <UbicacionCelda
                        instrumento={i}
                        nombres={catalogo ?? {}}
                      />
                      {puedeEditar && catalogo && instrumentos && (
                        <CambiarEstado
                          instrumento={i}
                          instrumentos={instrumentos}
                          catalogo={catalogo}
                          onRegistrado={recargar}
                          compacto
                        />
                      )}
                    </div>
                  </TableCell>
                  <TableCell className="whitespace-nowrap">
                    <BadgeEstado
                      estado={i.estado}
                      measurement={i.measurement}
                      catalogo={catalogo}
                    />
                  </TableCell>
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
