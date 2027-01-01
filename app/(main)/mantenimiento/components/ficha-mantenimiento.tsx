"use client";

import { FileText, History, Info, Package, Ruler } from "lucide-react";
import Link from "next/link";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { withBasePath } from "@/lib/base-path";
import type { CatalogoInventario } from "@/lib/inventario/models";
import { formatearBuenosAires } from "@/lib/inventario/presentacion";
import {
  conUnidad,
  formatearCantidad,
  nombreDeSitio,
} from "@/lib/inventario/repuestos/presentacion";
import type { MantenimientoConAsientos } from "@/lib/mantenimiento/models";
import {
  estadoDe,
  queSeMantuvo,
  textoDuracion,
} from "@/lib/mantenimiento/presentacion";
import { Dato, Tarjeta } from "../../inventario/components/ficha";
import AdjuntarDocumento from "./adjuntar-documento";
import { BadgeMantenimiento } from "./badge-mantenimiento";
import CerrarMantenimiento from "./cerrar-mantenimiento";
import ConMotivo from "./con-motivo";
import MarcoMantenimiento from "./marco";
import RepuestosMantenimiento from "./repuestos-mantenimiento";
import { useMantenimiento } from "./use-mantenimiento";

const ETIQUETA_ASIENTO = {
  cierre: "Cierre",
  reapertura: "Reapertura",
  anulacion: "Anulación",
} as const;

const kb = (n: number) =>
  n < 1024 * 1024
    ? `${Math.round(n / 1024)} KB`
    : `${(n / 1024 / 1024).toFixed(1).replace(".", ",")} MB`;

/** La historia del mantenimiento: cuándo se registró, cada cierre, reapertura y la anulación. */
function Historia({ m }: { m: MantenimientoConAsientos }) {
  return (
    <div className="overflow-x-auto rounded-lg border border-border bg-white shadow-sm">
      <Table>
        <TableHeader>
          <TableRow className="hover:bg-transparent">
            <TableHead>Qué</TableHead>
            <TableHead>Fecha y hora</TableHead>
            <TableHead>Detalle</TableHead>
            <TableHead>Registrado</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          <TableRow>
            <TableCell className="font-medium text-primary">Registro</TableCell>
            <TableCell className="whitespace-nowrap">
              {formatearBuenosAires(m.inicio)}
            </TableCell>
            <TableCell className="max-w-md whitespace-pre-wrap">
              {m.descripcion}
              {m.movimiento_salida_id !== null && (
                <div className="text-xs text-muted-foreground">
                  Lo abrió la salida #{m.movimiento_salida_id}
                </div>
              )}
            </TableCell>
            <TableCell className="whitespace-nowrap text-xs text-muted-foreground">
              {formatearBuenosAires(m.registrado_en)}
              <br />
              <span className="text-foreground">{m.registrado_por}</span>
            </TableCell>
          </TableRow>
          {m.asientos.map((a) => (
            <TableRow key={a.asiento_id}>
              <TableCell className="font-medium text-primary">
                {ETIQUETA_ASIENTO[a.tipo]}
              </TableCell>
              <TableCell className="whitespace-nowrap">
                {a.instante ? formatearBuenosAires(a.instante) : "—"}
              </TableCell>
              <TableCell className="max-w-md whitespace-pre-wrap">
                {a.tipo === "cierre"
                  ? (a.trabajo ?? (
                      <span className="text-muted-foreground">
                        Sin detalle del trabajo
                      </span>
                    ))
                  : a.motivo}
                {a.realizado_por && (
                  <div className="text-xs text-muted-foreground">
                    Lo hizo {a.realizado_por}
                  </div>
                )}
                {a.movimiento_id !== null && (
                  <div className="text-xs text-muted-foreground">
                    Con la vuelta #{a.movimiento_id}
                  </div>
                )}
              </TableCell>
              <TableCell className="whitespace-nowrap text-xs text-muted-foreground">
                {formatearBuenosAires(a.registrado_en)}
                <br />
                <span className="text-foreground">{a.registrado_por}</span>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}

/**
 * La ficha de un mantenimiento: qué se hizo, a qué o dónde, cuándo y por
 * quién, los repuestos (usados, llevados, devueltos, pendientes), los
 * patrones, los PDF y su historia. Abierto: se cierra, se le cargan
 * repuestos; cerrado: se reabre; siempre: se anula o se le adjunta un PDF.
 */
export default function FichaMantenimiento({
  id,
  catalogo,
  puedeEditar,
}: {
  id: number;
  catalogo: CatalogoInventario | null;
  puedeEditar: boolean;
}) {
  const {
    mantenimiento: m,
    repuestos,
    error,
    cargando,
    reintentar,
    recargar,
  } = useMantenimiento(id);
  const estado = m ? estadoDe(m) : null;
  const editable = puedeEditar && catalogo && m && !m.anulado;

  return (
    <MarcoMantenimiento
      titulo={
        m ? `${m.tipo_nombre} #${m.mantenimiento_id}` : `Mantenimiento #${id}`
      }
      descripcion={m ? queSeMantuvo(m) : "Qué se hizo, dónde y con qué."}
      insignia={estado && <BadgeMantenimiento estado={estado} />}
      volver={{ href: "/mantenimiento/registro", texto: "Registro" }}
      catalogo={catalogo}
      cargando={cargando}
      error={error}
      onReintentar={reintentar}
    >
      {m && (
        <div className="grid gap-4 lg:grid-cols-2">
          <Tarjeta titulo="Qué se hizo" icono={Info} className="lg:row-span-2">
            <dl className="divide-y divide-border">
              <Dato termino="Tipo">{m.tipo_nombre}</Dato>
              <Dato termino={m.instrument_id !== null ? "Equipo" : "Sitio"}>
                {m.instrument_id !== null ? (
                  <Link
                    href={`/inventario/equipos/${m.instrument_id}`}
                    className="text-accion underline-offset-4 hover:underline"
                  >
                    {queSeMantuvo(m)}
                  </Link>
                ) : (
                  queSeMantuvo(m)
                )}
              </Dato>
              {m.instrument_id !== null && (
                <Dato termino="Dónde">{nombreDeSitio(m)}</Dato>
              )}
              <Dato termino="Proveedor">
                {m.proveedor ?? (
                  <span className="font-normal text-muted-foreground">
                    Ninguno
                  </span>
                )}
              </Dato>
              {m.remito && <Dato termino="Remito u orden">{m.remito}</Dato>}
              <Dato termino={m.tipo === "configuracion" ? "Cuándo" : "Empezó"}>
                {formatearBuenosAires(m.inicio)}
              </Dato>
              {m.tipo !== "configuracion" && (
                <Dato termino="Terminó">
                  {m.fin ? (
                    formatearBuenosAires(m.fin)
                  ) : (
                    <span className="font-normal text-aviso-fuerte">
                      Sigue abierto
                    </span>
                  )}
                  {!m.anulado && (
                    <div className="text-xs font-normal text-muted-foreground">
                      {textoDuracion(m)}
                    </div>
                  )}
                </Dato>
              )}
              <Dato
                termino={m.fin ? "Falla o motivo" : "Qué falla o qué se hace"}
              >
                <span className="whitespace-pre-wrap font-normal">
                  {m.descripcion}
                </span>
              </Dato>
              {m.trabajo && (
                <Dato termino="Trabajo hecho">
                  <span className="whitespace-pre-wrap font-normal">
                    {m.trabajo}
                  </span>
                </Dato>
              )}
              {m.realizado_por && (
                <Dato termino="Lo hizo">{m.realizado_por}</Dato>
              )}
              {m.anulado && (
                <Dato termino="Anulado">
                  <span className="font-normal">
                    {m.anulado_en && formatearBuenosAires(m.anulado_en)} por{" "}
                    {m.anulado_por}: {m.motivo_anulacion}
                  </span>
                </Dato>
              )}
            </dl>
            {editable && (
              <div className="mt-2 flex flex-wrap gap-2 border-t border-border pt-3 pb-1">
                {m.abierto && (
                  <>
                    <CerrarMantenimiento
                      mantenimiento={m}
                      catalogo={catalogo}
                      repuestos={repuestos}
                      onCerrado={recargar}
                    />
                    <RepuestosMantenimiento
                      mantenimiento={m}
                      catalogo={catalogo}
                      repuestos={repuestos}
                      onRegistrado={recargar}
                    />
                  </>
                )}
                {!m.abierto && m.tipo !== "configuracion" && (
                  <ConMotivo
                    accion="reabrir"
                    mantenimiento={m}
                    onHecho={recargar}
                  />
                )}
                <ConMotivo
                  accion="anular"
                  mantenimiento={m}
                  onHecho={recargar}
                />
              </div>
            )}
            {m.abierto && m.movimiento_salida_id !== null && (
              <p className="mt-1 text-sm text-muted-foreground">
                Lo abrió la salida del equipo: se cierra solo cuando se registra
                su vuelta con «Cambiar ubicación o estado». «Cerrar» lo cierra
                sin moverlo (si el trabajo terminó y el equipo todavía no
                volvió).
              </p>
            )}
          </Tarjeta>

          <Tarjeta titulo="Repuestos" icono={Package}>
            {m.repuestos.length === 0 ? (
              <p className="py-2 text-sm text-muted-foreground">
                No se usó ni se llevó ningún repuesto.
              </p>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow className="hover:bg-transparent">
                    <TableHead>Repuesto</TableHead>
                    <TableHead className="text-right">Usados</TableHead>
                    <TableHead className="text-right">Llevados</TableHead>
                    <TableHead className="text-right">Volvieron</TableHead>
                    <TableHead className="text-right">Pendientes</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {m.repuestos.map((r) => (
                    <TableRow key={r.repuesto_id}>
                      <TableCell>
                        <Link
                          href={`/inventario/repuestos/${r.repuesto_id}`}
                          className="font-medium text-accion underline-offset-4 hover:underline"
                        >
                          {r.descripcion}
                        </Link>
                        <div className="text-xs text-muted-foreground">
                          {r.marca}{" "}
                          <span className="font-mono">{r.numero_parte}</span> ·{" "}
                          {r.unidad}
                        </div>
                      </TableCell>
                      {[r.consumidos, r.llevados, r.devueltos].map((n, k) => (
                        <TableCell
                          // biome-ignore lint/suspicious/noArrayIndexKey: columnas fijas
                          key={k}
                          className="text-right tabular-nums"
                        >
                          {n > 0 ? formatearCantidad(n) : "—"}
                        </TableCell>
                      ))}
                      <TableCell
                        className={
                          r.pendientes > 0
                            ? "text-right font-medium text-aviso-fuerte tabular-nums"
                            : "text-right tabular-nums"
                        }
                      >
                        {r.pendientes > 0
                          ? formatearCantidad(r.pendientes)
                          : "—"}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
            {m.repuestos_pendientes > 0 && (
              <p className="mt-1 text-sm text-aviso-fuerte">
                Hay repuestos llevados sin resolver: al cerrarlo se indica
                cuáles se usaron y cuáles volvieron.
              </p>
            )}
          </Tarjeta>

          {(m.equipos.length > 0 || m.cilindros.length > 0) && (
            <Tarjeta titulo="Con qué se hizo" icono={Ruler}>
              <ul className="space-y-1 py-1 text-sm">
                {m.equipos.map((e) => (
                  <li key={e.instrument_id}>
                    <Link
                      href={`/inventario/equipos/${e.instrument_id}`}
                      className="text-accion underline-offset-4 hover:underline"
                    >
                      {e.nombre}
                    </Link>
                  </li>
                ))}
                {m.cilindros.map((c) => (
                  <li key={c.cilindro_id}>
                    <Link
                      href={`/inventario/cilindros/${c.cilindro_id}`}
                      className="text-accion underline-offset-4 hover:underline"
                    >
                      Cilindro {c.numero}
                    </Link>{" "}
                    <span className="text-muted-foreground">
                      · {c.gas.toUpperCase()}{" "}
                      {conUnidad(c.concentracion, c.unidad)}
                    </span>
                  </li>
                ))}
              </ul>
            </Tarjeta>
          )}

          <Tarjeta titulo="Documentos" icono={FileText}>
            {m.documentos.length === 0 ? (
              <p className="py-2 text-sm text-muted-foreground">
                Sin PDF: el informe del service o el remito se adjuntan acá.
              </p>
            ) : (
              <ul className="space-y-1 py-1 text-sm">
                {m.documentos.map((d) => (
                  <li key={d.documento_id}>
                    <a
                      href={withBasePath(
                        `/api/inventario/documentos/${d.documento_id}`,
                      )}
                      target="_blank"
                      rel="noreferrer"
                      className="text-accion underline-offset-4 hover:underline"
                    >
                      {d.nombre_archivo}
                    </a>{" "}
                    <span className="text-xs text-muted-foreground">
                      {kb(d.tamano_bytes)} · {formatearBuenosAires(d.subido_en)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
            {editable && (
              <div className="mt-2 border-t border-border pt-3 pb-1">
                <AdjuntarDocumento mantenimiento={m} onAdjuntado={recargar} />
              </div>
            )}
          </Tarjeta>
        </div>
      )}

      {m && (
        <section className="space-y-2">
          <h2 className="flex items-center gap-2 text-base font-semibold text-primary">
            <History className="h-4 w-4 text-primary/60" aria-hidden />
            Historia
            <span className="text-xs font-normal text-muted-foreground">
              Horas de Buenos Aires
            </span>
          </h2>
          <Historia m={m} />
        </section>
      )}
    </MarcoMantenimiento>
  );
}
