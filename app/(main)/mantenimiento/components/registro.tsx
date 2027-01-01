"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { CatalogoInventario } from "@/lib/inventario/models";
import { fechaBuenosAires } from "@/lib/inventario/presentacion";
import { nombreDeSitio } from "@/lib/inventario/repuestos/presentacion";
import type { Mantenimiento } from "@/lib/mantenimiento/models";
import {
  dondeSeHizo,
  ETIQUETA_ESTADO,
  estadoDe,
  filtrarMantenimientos,
  queSeMantuvo,
  textoDuracion,
} from "@/lib/mantenimiento/presentacion";
import { cn } from "@/lib/utils";
import {
  Buscador,
  FilaFiltros,
  Selector,
  TODAS,
} from "../../inventario/components/filtros";
import {
  BotonVerFicha,
  LISTA_TARJETAS,
  TarjetaInventario,
} from "../../inventario/components/tarjeta";
import { BadgeMantenimiento } from "./badge-mantenimiento";
import MarcoMantenimiento from "./marco";
import RegistrarMantenimiento from "./registrar-mantenimiento";
import { useMantenimientos } from "./use-mantenimiento";

const ACCIONES = "w-px whitespace-nowrap";
// Como las listas del inventario: la tabla pide ~915 px de marco, con el ícono
// y el texto de su botón; debajo, una tarjeta por mantenimiento.
const SOLO_TABLA = "hidden @min-[920px]/marco:block";
const SOLO_TARJETAS = "@min-[920px]/marco:hidden";

function resumen(visibles: Mantenimiento[], total: number) {
  const n = visibles.length;
  const cuenta = n === total ? `${n}` : `${n} de ${total}`;
  const abiertos = visibles.filter((m) => estadoDe(m) === "abierto").length;
  const palabra = n === 1 ? "mantenimiento" : "mantenimientos";
  return abiertos > 0
    ? `${cuenta} ${palabra}: ${abiertos} ${abiertos === 1 ? "abierto" : "abiertos"}`
    : `${cuenta} ${palabra}`;
}

/** El estado y cuánto duró o lleva, en dos líneas. */
function Estado({ m }: { m: Mantenimiento }) {
  return (
    <div className="space-y-0.5">
      <BadgeMantenimiento estado={estadoDe(m)} />
      {!m.anulado && (
        <div className="text-xs text-muted-foreground">{textoDuracion(m)}</div>
      )}
    </div>
  );
}

/**
 * El registro de mantenimiento: todos, del más nuevo al más viejo, con
 * filtros. Los anulados quedan, en gris. Cada uno lleva a su ficha.
 */
export default function Registro({
  catalogo,
  puedeEditar,
}: {
  catalogo: CatalogoInventario | null;
  puedeEditar: boolean;
}) {
  const router = useRouter();
  const {
    mantenimientos,
    instrumentos,
    repuestos,
    error,
    cargando,
    reintentar,
  } = useMantenimientos();
  const [texto, setTexto] = useState("");
  const [tipo, setTipo] = useState(TODAS);
  const [sitio, setSitio] = useState(TODAS);
  const [estado, setEstado] = useState(TODAS);

  const visibles = useMemo(
    () =>
      filtrarMantenimientos(mantenimientos ?? [], {
        texto,
        tipo: tipo === TODAS ? "__todos__" : tipo,
        sitio: sitio === TODAS ? "__todos__" : sitio,
        estado: estado === TODAS ? "__todos__" : estado,
      }),
    [mantenimientos, texto, tipo, sitio, estado],
  );
  // Solo los sitios que aparecen en el registro.
  const sitios = useMemo(() => {
    const vistos = new Map<string, string>();
    for (const m of mantenimientos ?? []) {
      vistos.set(m.sitio_code, nombreDeSitio(m));
    }
    return [...vistos].map(([valor, t]) => ({ valor, texto: t }));
  }, [mantenimientos]);

  const enlace = (m: Mantenimiento) =>
    `/mantenimiento/registro/${m.mantenimiento_id}`;

  return (
    <MarcoMantenimiento
      titulo="Mantenimiento"
      descripcion="Todo lo que se le hizo a los equipos y a las estaciones: preventivos, correctivos, calibraciones, verificaciones y cambios de configuración, con sus repuestos."
      catalogo={catalogo}
      cargando={cargando}
      error={error}
      onReintentar={reintentar}
      llenarAlto
      acciones={
        puedeEditar &&
        catalogo &&
        instrumentos && (
          <RegistrarMantenimiento
            catalogo={catalogo}
            instrumentos={instrumentos}
            repuestos={repuestos}
            onRegistrado={(id) => router.push(`/mantenimiento/registro/${id}`)}
          />
        )
      }
    >
      <FilaFiltros
        buscador={
          <Buscador
            id="mant-buscar"
            valor={texto}
            onCambio={setTexto}
            placeholder="Equipo, falla, proveedor, remito"
          />
        }
        activos={[tipo, sitio, estado].filter((v) => v !== TODAS).length}
        onLimpiar={() => {
          setTipo(TODAS);
          setSitio(TODAS);
          setEstado(TODAS);
        }}
        resultado={mantenimientos && resumen(visibles, mantenimientos.length)}
      >
        <Selector
          id="mant-tipo-filtro"
          etiqueta="Tipo"
          valor={tipo}
          onCambio={setTipo}
          todas="Todos"
          opciones={(catalogo?.tipos_mantenimiento ?? []).map((t) => ({
            valor: t.tipo,
            texto: t.nombre,
          }))}
        />
        <Selector
          id="mant-sitio-filtro"
          etiqueta="Dónde"
          valor={sitio}
          onCambio={setSitio}
          opciones={sitios}
        />
        <Selector
          id="mant-estado-filtro"
          etiqueta="Estado"
          valor={estado}
          onCambio={setEstado}
          todas="Todos"
          opciones={(["abierto", "cerrado", "anulado"] as const).map((e) => ({
            valor: e,
            texto: ETIQUETA_ESTADO[e],
          }))}
        />
      </FilaFiltros>

      {visibles.length > 0 && (
        <ul className={`${SOLO_TARJETAS} ${LISTA_TARJETAS}`}>
          {visibles.map((m) => (
            <li key={m.mantenimiento_id}>
              <TarjetaInventario
                href={enlace(m)}
                titulo={`${m.tipo_nombre} #${m.mantenimiento_id}`}
                subtitulo={`${fechaBuenosAires(m.inicio)} · ${queSeMantuvo(m)}`}
                insignia={<Estado m={m} />}
                datos={[
                  ["Dónde", dondeSeHizo(m)],
                  [
                    "Qué",
                    <p key="q" className="line-clamp-3">
                      {m.descripcion}
                    </p>,
                  ],
                ]}
                acciones={
                  <BotonVerFicha
                    href={enlace(m)}
                    de={`del mantenimiento #${m.mantenimiento_id}`}
                  />
                }
              />
            </li>
          ))}
        </ul>
      )}
      {visibles.length > 0 && (
        <div
          className={`${SOLO_TABLA} overflow-x-auto rounded-lg border border-border bg-white shadow-sm md:min-h-0 md:overflow-y-auto`}
        >
          <Table>
            <TableHeader className="sticky top-0 bg-white">
              <TableRow>
                <TableHead>Fecha</TableHead>
                <TableHead>Tipo</TableHead>
                <TableHead>Equipo o sitio</TableHead>
                <TableHead>Dónde</TableHead>
                <TableHead>Qué</TableHead>
                <TableHead>Estado</TableHead>
                <TableHead className={ACCIONES}>
                  <span className="sr-only">Acciones</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {visibles.map((m) => (
                <TableRow
                  key={m.mantenimiento_id}
                  className={cn(m.anulado && "text-muted-foreground")}
                >
                  <TableCell className="whitespace-nowrap tabular-nums">
                    {fechaBuenosAires(m.inicio)}
                  </TableCell>
                  <TableCell className="whitespace-nowrap">
                    <Link
                      href={enlace(m)}
                      className="font-medium text-accion underline-offset-4 hover:underline"
                    >
                      {m.tipo_nombre}
                    </Link>
                    <div className="text-xs text-muted-foreground tabular-nums">
                      #{m.mantenimiento_id}
                    </div>
                  </TableCell>
                  <TableCell className="whitespace-nowrap">
                    {m.instrument_id !== null && m.marca && m.modelo ? (
                      <>
                        <Link
                          href={`/inventario/equipos/${m.instrument_id}`}
                          className="text-accion underline-offset-4 hover:underline"
                        >
                          {m.marca} {m.modelo}
                        </Link>
                        <div className="font-mono text-xs text-muted-foreground">
                          {m.serie}
                        </div>
                      </>
                    ) : (
                      queSeMantuvo(m)
                    )}
                  </TableCell>
                  <TableCell className="whitespace-nowrap">
                    {nombreDeSitio(m)}
                    {m.proveedor && (
                      <div className="text-xs text-muted-foreground">
                        {m.proveedor}
                      </div>
                    )}
                  </TableCell>
                  <TableCell className="min-w-56 max-w-md">
                    <p className="line-clamp-2">{m.descripcion}</p>
                  </TableCell>
                  <TableCell className="whitespace-nowrap">
                    <Estado m={m} />
                  </TableCell>
                  <TableCell className={ACCIONES}>
                    <BotonVerFicha
                      href={enlace(m)}
                      de={`del mantenimiento #${m.mantenimiento_id}`}
                    />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
      {mantenimientos && visibles.length === 0 && !error && (
        <p className="text-sm text-muted-foreground">
          {mantenimientos.length === 0
            ? `Todavía no se registró ningún mantenimiento.${puedeEditar ? " «Registrar» agrega el primero." : ""}`
            : "Ningún mantenimiento coincide con la búsqueda y los filtros."}
        </p>
      )}
    </MarcoMantenimiento>
  );
}
