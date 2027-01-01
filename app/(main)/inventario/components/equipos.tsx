"use client";

import { FileText } from "lucide-react";
import Link from "next/link";
import { type ReactNode, useMemo, useState } from "react";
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
  opcionesUbicacion,
  proveedorDelEquipo,
  SIN_ESTADO,
  sitioDelEquipo,
} from "@/lib/inventario/presentacion";
import { BadgeEstado } from "./badge-estado";
import { Buscador, FilaFiltros, Selector, TODAS } from "./filtros";
import MarcoInventario from "./marco";
import NuevoInstrumento from "./nuevo-instrumento";
import RegistrarIntervencion from "./registrar-intervencion";
import { useInventario } from "./use-inventario";

/**
 * El sitio, o «Sin ubicar»; uno dado de baja no está en ningún lado. En
 * mantenimiento, debajo, el proveedor que lo tiene (data V32).
 */
function UbicacionCelda({
  instrumento: i,
  nombres,
}: {
  instrumento: Instrumento;
  nombres: Nombres;
}) {
  const sitio = sitioDelEquipo(i, nombres);
  const proveedor = proveedorDelEquipo(i);
  if (sitio && proveedor) {
    return (
      <>
        {sitio}
        <span className="block text-xs text-muted-foreground">{proveedor}</span>
      </>
    );
  }
  if (sitio) return sitio;
  if (i.estado === ESTADO_BAJA) {
    return <span className="text-muted-foreground">—</span>;
  }
  return <Badge variant="outline">Sin ubicar</Badge>;
}

/**
 * Las columnas de datos nunca bajan de su texto más largo
 * (`whitespace-nowrap`) y se reparten lo que sobra del ancho, cada una en
 * proporción a su texto (el reparto automático de la tabla). La de los botones
 * mide lo justo (`ACCIONES`): en una pantalla ancha no queda un hueco entre el
 * estado y los botones. Si no entra, la tabla se desplaza de costado.
 */
/** «Ver ficha», al final de la fila o de la tarjeta. */
function BotonFicha({
  instrumento: i,
  claseTexto,
}: {
  instrumento: Instrumento;
  /** La tabla esconde el texto si no entra: queda el ícono, con su título. */
  claseTexto?: string;
}) {
  return (
    <Button variant="outline" size="xs" asChild>
      <Link
        href={`/inventario/equipos/${i.instrument_id}`}
        title="Ver ficha"
        aria-label={`Ver ficha de ${i.marca} ${i.modelo} ${i.serie}`}
      >
        <FileText />
        <span className={claseTexto}>Ver ficha</span>
      </Link>
    </Button>
  );
}

/** Un equipo cuando la tabla no entra: lo mismo que su fila. */
function TarjetaEquipo({
  instrumento: i,
  nombres,
  catalogo,
  acciones,
}: {
  instrumento: Instrumento;
  nombres: Nombres;
  catalogo: CatalogoInventario | null;
  acciones: ReactNode;
}) {
  return (
    <article className="flex h-full flex-col gap-3 rounded-lg border border-border bg-white p-3 shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <Link
            href={`/inventario/equipos/${i.instrument_id}`}
            className="font-medium text-accion underline-offset-4 hover:underline"
          >
            {i.marca} {i.modelo}
          </Link>
          <p className="font-mono text-xs text-muted-foreground">{i.serie}</p>
        </div>
        <BadgeEstado estado={i.estado} catalogo={catalogo} />
      </div>
      <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm">
        <dt className="text-muted-foreground">Clase</dt>
        <dd>
          {catalogo?.clases.find((x) => x.clase === i.clase)?.nombre ?? i.clase}
        </dd>
        <dt className="text-muted-foreground">Ubicación</dt>
        <dd>
          <UbicacionCelda instrumento={i} nombres={nombres} />
        </dd>
      </dl>
      <div className="mt-auto flex items-center justify-end gap-1.5">
        {acciones}
      </div>
    </article>
  );
}

const COLUMNA = "whitespace-nowrap pr-3";
const ACCIONES = "w-px whitespace-nowrap pr-3";

// Los anchos son los del marco (`@container/marco`, su ancho sin el padding),
// no los de la ventana: con la barra lateral abierta el marco es 280 px más
// angosto. La tabla con el texto de los botones («Cambiar», «Ver ficha») pide ~1055 px; sin él, ~940.
// Debajo de eso no entra: una tarjeta por equipo. Con la barra abierta: 1440
// lleva texto, 1366 y 1280 solo íconos, 1024 tarjetas.
/** Desde este ancho del marco, la tabla; debajo, las tarjetas. */
const SOLO_TABLA = "hidden @min-[940px]/marco:block";
const SOLO_TARJETAS = "@min-[940px]/marco:hidden";
/** El texto de los botones de la fila: debajo de este ancho, solo el ícono. */
const TEXTO_BOTON = "hidden @min-[1060px]/marco:inline";

/** Todos los equipos en una tabla, con filtros. Cada uno lleva a su ficha. */
export default function Equipos({
  catalogo,
  puedeEditar,
}: {
  catalogo: CatalogoInventario | null;
  puedeEditar: boolean;
}) {
  const { instrumentos, error, cargando, reintentar, recargar } =
    useInventario();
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
      onReintentar={reintentar}
      acciones={
        puedeEditar && catalogo && <NuevoInstrumento catalogo={catalogo} />
      }
      llenarAlto
    >
      <FilaFiltros
        buscador={
          <Buscador id="equipos-buscar" valor={texto} onCambio={setTexto} />
        }
        activos={
          [clase, marca, modelo, ubicacion, estado].filter((v) => v !== TODAS)
            .length
        }
        onLimpiar={() => {
          setClase(TODAS);
          setMarca(TODAS);
          setModelo(TODAS);
          setUbicacion(TODAS);
          setEstado(TODAS);
        }}
        resultado={
          instrumentos &&
          (visibles.length === instrumentos.length
            ? `${instrumentos.length} equipos`
            : `${visibles.length} de ${instrumentos.length} equipos`)
        }
      >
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
        />
        <Selector
          id="equipos-modelo"
          etiqueta="Modelo"
          valor={modelo}
          onCambio={setModelo}
          opciones={modelos}
          todas="Todos"
        />
        <Selector
          id="equipos-ubicacion"
          etiqueta="Ubicación"
          valor={ubicacion}
          onCambio={setUbicacion}
          opciones={opcionesUbicacion(
            catalogo?.sitios ?? [],
            instrumentos ?? [],
          )}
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
      </FilaFiltros>

      {visibles.length > 0 && (
        // Angosto (un teléfono, una notebook chica con la barra abierta):
        // una tarjeta por equipo con lo mismo que la fila.
        <ul
          className={`${SOLO_TARJETAS} grid content-start gap-3 @min-[640px]/marco:grid-cols-2 md:min-h-0 md:overflow-y-auto`}
        >
          {visibles.map((i) => (
            <li key={i.instrument_id}>
              <TarjetaEquipo
                instrumento={i}
                nombres={catalogo ?? {}}
                catalogo={catalogo}
                acciones={
                  <>
                    {puedeEditar && catalogo && instrumentos && (
                      <RegistrarIntervencion
                        instrumento={i}
                        instrumentos={instrumentos}
                        catalogo={catalogo}
                        onRegistrado={recargar}
                        compacto
                      />
                    )}
                    <BotonFicha instrumento={i} />
                  </>
                }
              />
            </li>
          ))}
        </ul>
      )}
      {visibles.length > 0 && (
        // Scrollea la tabla, no la página (el encabezado de la tabla es
        // sticky). Se achica hasta el alto que deja el marco.
        <div
          className={`${SOLO_TABLA} overflow-x-auto rounded-lg border border-border bg-white shadow-sm md:min-h-0 md:overflow-y-auto`}
        >
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className={COLUMNA}>Marca</TableHead>
                <TableHead className={COLUMNA}>Modelo</TableHead>
                <TableHead className={COLUMNA}>N.º de serie</TableHead>
                <TableHead className={COLUMNA}>Clase</TableHead>
                <TableHead className={COLUMNA}>Ubicación</TableHead>
                <TableHead className={COLUMNA}>Estado</TableHead>
                <TableHead className={ACCIONES}>
                  <span className="sr-only">Acciones</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {visibles.map((i) => (
                <TableRow key={i.instrument_id}>
                  <TableCell className={COLUMNA}>{i.marca}</TableCell>
                  <TableCell className={COLUMNA}>
                    <Link
                      href={`/inventario/equipos/${i.instrument_id}`}
                      className="text-accion underline-offset-4 hover:underline"
                    >
                      {i.modelo}
                    </Link>
                  </TableCell>
                  <TableCell className={`${COLUMNA} font-mono text-xs`}>
                    {i.serie}
                  </TableCell>
                  <TableCell className={COLUMNA}>
                    {nombreClase(i.clase)}
                  </TableCell>
                  {/* Sin fechas «desde»: la lista queda limpia y la ficha
                      tiene desde cuándo está en cada sitio y en cada estado. */}
                  <TableCell className={COLUMNA}>
                    <UbicacionCelda instrumento={i} nombres={catalogo ?? {}} />
                  </TableCell>
                  <TableCell className={COLUMNA}>
                    <BadgeEstado estado={i.estado} catalogo={catalogo} />
                  </TableCell>
                  <TableCell className={ACCIONES}>
                    <div className="flex items-center justify-end gap-1.5">
                      {puedeEditar && catalogo && instrumentos && (
                        <RegistrarIntervencion
                          instrumento={i}
                          instrumentos={instrumentos}
                          catalogo={catalogo}
                          onRegistrado={recargar}
                          compacto
                          claseTexto={TEXTO_BOTON}
                        />
                      )}
                      <BotonFicha instrumento={i} claseTexto={TEXTO_BOTON} />
                    </div>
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
