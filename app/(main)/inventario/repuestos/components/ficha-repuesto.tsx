"use client";

import { BookOpen, Tag, Warehouse } from "lucide-react";
import type { CatalogoInventario } from "@/lib/inventario/models";
import { formatearBuenosAires } from "@/lib/inventario/presentacion";
import {
  conUnidad,
  nombreDeSitio,
} from "@/lib/inventario/repuestos/presentacion";
import { type NombreRepuesto, tituloRepuesto } from "@/lib/inventario/titulos";
import { Dato, Tarjeta } from "../../components/ficha";
import MarcoInventario from "../../components/marco";
import EditarRepuesto from "./editar-repuesto";
import RegistrarMovimientoRepuesto from "./registrar-movimiento";
import { marcasDe } from "./repuestos";
import { BadgeSinStock, SirvePara } from "./stock";
import TablaMovimientosStock from "./tabla-movimientos";
import { useRepuestos } from "./use-repuestos";

/**
 * La ficha de un repuesto: sus datos de catálogo, cuánto hay en cada sitio y
 * su libro. Los movimientos de stock se registran desde acá.
 */
export default function FichaRepuesto({
  id,
  nombre,
  catalogo,
  puedeEditar,
}: {
  id: number;
  /** Leído en el servidor: el título y la pestaña ya lo llevan al cargar. */
  nombre: NombreRepuesto | null;
  catalogo: CatalogoInventario | null;
  puedeEditar: boolean;
}) {
  const {
    repuestos,
    proveedores,
    movimientos,
    error,
    cargando,
    reintentar,
    recargar,
  } = useRepuestos({ repuesto_id: id });
  const repuesto = repuestos?.find((r) => r.repuesto_id === id) ?? null;
  const conNombre: NombreRepuesto | null = repuesto ?? nombre;

  return (
    <MarcoInventario
      titulo={conNombre ? tituloRepuesto(conNombre) : "Ficha del repuesto"}
      nombrePropio={conNombre !== null}
      descripcion={
        repuesto?.descripcion ??
        "Sus datos, cuánto hay en cada lugar y todo lo que entró, se movió o se consumió."
      }
      insignia={
        repuesto &&
        (repuesto.cantidad_total > 0 ? (
          <span className="text-sm font-medium tabular-nums text-primary/80">
            {conUnidad(repuesto.cantidad_total, repuesto.unidad)} en total
          </span>
        ) : (
          <BadgeSinStock />
        ))
      }
      volver={{ href: "/inventario/repuestos", texto: "Repuestos" }}
      catalogo={catalogo}
      cargando={cargando}
      error={error}
      onReintentar={reintentar}
      // Sin «Dar de alta»: es la acción de la lista, no de esta ficha.
    >
      {repuestos && !repuesto && !error && (
        <p className="text-sm text-muted-foreground">
          No hay ningún repuesto con ese número.
        </p>
      )}

      {repuesto && (
        <div className="grid gap-4 lg:grid-cols-2">
          <Tarjeta titulo="Stock por ubicación" icono={Warehouse}>
            {repuesto.stock.length > 0 ? (
              <dl className="divide-y divide-border">
                {repuesto.stock.map((s) => (
                  <Dato key={s.sitio_code} termino={nombreDeSitio(s)}>
                    <div className="space-y-0.5">
                      <div className="tabular-nums">
                        {conUnidad(s.cantidad, repuesto.unidad)}
                      </div>
                      <div className="text-xs font-normal text-muted-foreground">
                        último movimiento el{" "}
                        {formatearBuenosAires(s.ultimo_movimiento)}
                      </div>
                    </div>
                  </Dato>
                ))}
              </dl>
            ) : (
              <p className="py-2 text-sm text-muted-foreground">
                No hay en ningún sitio. Lo que llega se registra con un ingreso.
              </p>
            )}
            {puedeEditar && catalogo && (
              <div className="mt-2 flex flex-wrap gap-2 border-t border-border pt-3 pb-1">
                <RegistrarMovimientoRepuesto
                  repuesto={repuesto}
                  catalogo={catalogo}
                  proveedores={proveedores}
                  onProveedores={recargar}
                  onRegistrado={recargar}
                />
              </div>
            )}
          </Tarjeta>

          <Tarjeta titulo="Datos del repuesto" icono={Tag}>
            <dl className="divide-y divide-border">
              <Dato termino="Marca">{repuesto.marca}</Dato>
              <Dato termino="Número de parte">
                <span className="font-mono">{repuesto.numero_parte}</span>
              </Dato>
              <Dato termino="Descripción">{repuesto.descripcion}</Dato>
              <Dato termino="Se cuenta por">{repuesto.unidad}</Dato>
              <Dato termino="Sirve para">
                <SirvePara repuesto={repuesto} />
              </Dato>
            </dl>
            {puedeEditar && catalogo && (
              <div className="mt-2 flex flex-wrap gap-2 border-t border-border pt-3 pb-1">
                <EditarRepuesto
                  catalogo={catalogo}
                  repuesto={repuesto}
                  marcas={marcasDe(repuestos)}
                  onGuardado={recargar}
                />
              </div>
            )}
          </Tarjeta>
        </div>
      )}

      {repuesto && movimientos && movimientos.length > 0 && (
        <section className="space-y-2">
          <h2 className="flex items-center gap-2 text-base font-semibold text-primary">
            <BookOpen className="h-4 w-4 text-primary/60" aria-hidden />
            Libro
            <span className="text-xs font-normal text-muted-foreground">
              Horas de Buenos Aires
            </span>
          </h2>
          <TablaMovimientosStock
            movimientos={movimientos}
            unidad={repuesto.unidad}
            puedeEditar={puedeEditar}
            onAnulado={recargar}
          />
        </section>
      )}
    </MarcoInventario>
  );
}
