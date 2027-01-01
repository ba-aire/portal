"use client";

import { History, Info, MapPin } from "lucide-react";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { type CatalogoInventario, ESTADO_BAJA } from "@/lib/inventario/models";
import {
  proveedorDelEquipo,
  recorridoDelEquipo,
  sitioDelEquipo,
  textoLimiteDeteccion,
  textoRango,
  ubicadoDesde,
} from "@/lib/inventario/presentacion";
import { type NombreEquipo, tituloEquipo } from "@/lib/inventario/titulos";
import RegistrarMantenimiento from "../../mantenimiento/components/registrar-mantenimiento";
import { BadgeEstado } from "./badge-estado";
import CambiarEstado from "./cambiar-estado";
import DarDeBaja from "./dar-de-baja";
import { ConDesde, Dato, Tarjeta } from "./ficha";
import MarcoInventario from "./marco";
import TablaMovimientos from "./tabla-movimientos";
import { useInventario } from "./use-inventario";

/**
 * La ficha de un equipo: qué es, dónde está y su historia, con sus
 * movimientos y sus mantenimientos juntos (data V34). Es el lugar donde se van
 * a sumar las alarmas (ADR 0019 de infra). Los cilindros de gas patrón no son
 * equipos: tienen su propia vista.
 */
export default function FichaEquipo({
  id,
  nombre,
  catalogo,
  puedeEditar,
}: {
  id: number;
  /** Leído en el servidor: el título y la pestaña ya lo llevan al cargar. */
  nombre: NombreEquipo | null;
  catalogo: CatalogoInventario | null;
  puedeEditar: boolean;
}) {
  const {
    instrumentos,
    movimientos,
    mantenimientos,
    repuestos,
    error,
    cargando,
    reintentar,
    recargar,
  } = useInventario({ instrument_id: id });
  const equipo = instrumentos?.find((i) => i.instrument_id === id) ?? null;
  const nombres = catalogo ?? {};
  const deBaja = equipo?.estado === ESTADO_BAJA;
  const limite = equipo ? textoLimiteDeteccion(equipo) : null;
  // El que llegó con la lista, si ya llegó; si no, el del servidor.
  const conNombre: NombreEquipo | null = equipo ?? nombre;
  const nombreClase = equipo
    ? (catalogo?.clases.find((c) => c.clase === equipo.clase)?.nombre ??
      equipo.clase)
    : "";

  return (
    <MarcoInventario
      titulo={conNombre ? tituloEquipo(conNombre) : "Ficha del equipo"}
      nombrePropio={conNombre !== null}
      descripcion={
        conNombre ? (
          <>
            N.º de serie <span className="font-mono">{conNombre.serie}</span>
            {nombreClase && ` · ${nombreClase}`}
          </>
        ) : (
          "Sus datos, dónde está y todo lo que se registró de él."
        )
      }
      insignia={
        equipo && <BadgeEstado estado={equipo.estado} catalogo={catalogo} />
      }
      volver={{ href: "/inventario/equipos", texto: "Equipos" }}
      catalogo={catalogo}
      cargando={cargando}
      error={error}
      onReintentar={reintentar}
      // Sin «Dar de alta»: es la acción de la lista, no de esta ficha.
    >
      {instrumentos && !equipo && !error && (
        <p className="text-sm text-muted-foreground">
          {movimientos && movimientos.length > 0
            ? "Este equipo ya no está en el inventario: su alta fue anulada. Abajo queda su historia."
            : "No hay ningún equipo con ese número."}
        </p>
      )}

      {equipo && (
        <div className="grid gap-4 lg:grid-cols-2">
          <Tarjeta titulo="Dónde está y en qué estado" icono={MapPin}>
            <dl className="divide-y divide-border">
              {/* El sitio, y el estado aparte: qué hace ahí («Midiendo NOx»,
                  «A prueba (O3)»), que la base deduce del sitio y del puesto
                  (data V32). */}
              <Dato termino="Ubicación">
                <ConDesde desde={ubicadoDesde(equipo)}>
                  {sitioDelEquipo(equipo, nombres) ??
                    (deBaja ? (
                      "Fuera del inventario"
                    ) : (
                      <Badge variant="outline">Sin ubicar</Badge>
                    ))}
                </ConDesde>
              </Dato>
              {equipo.estado === "en_mantenimiento" && (
                // Quién lo tiene (data V32): obligatorio en el service, y en
                // el laboratorio solo si lo atiende un proveedor.
                <Dato termino="Proveedor">
                  {proveedorDelEquipo(equipo) ?? (
                    <span className="text-muted-foreground">Ninguno</span>
                  )}
                </Dato>
              )}
              <Dato termino="Estado">
                <ConDesde desde={equipo.estado_desde}>
                  <BadgeEstado estado={equipo.estado} catalogo={catalogo} />
                </ConDesde>
              </Dato>
              {equipo.montado_en_id !== null && (
                // Una bomba en uso (data V34): sigue al equipo donde está.
                <Dato termino="Montada en">
                  <Link
                    href={`/inventario/equipos/${equipo.montado_en_id}`}
                    className="text-accion underline-offset-4 hover:underline"
                  >
                    {equipo.montado_en}
                  </Link>
                </Dato>
              )}
              {equipo.bomba_id !== null && (
                <Dato termino="Bomba">
                  <Link
                    href={`/inventario/equipos/${equipo.bomba_id}`}
                    className="text-accion underline-offset-4 hover:underline"
                  >
                    {equipo.bomba}
                  </Link>
                </Dato>
              )}
              {equipo.mantenimiento_abierto_id !== null && (
                <Dato termino="Mantenimiento">
                  <Link
                    href={`/mantenimiento/registro/${equipo.mantenimiento_abierto_id}`}
                    className="text-accion underline-offset-4 hover:underline"
                  >
                    Abierto, #{equipo.mantenimiento_abierto_id}
                  </Link>
                </Dato>
              )}
            </dl>
            {deBaja && (
              <p className="mt-1 text-sm text-muted-foreground">
                Dado de baja: no admite movimientos. Si fue un error, se anula
                la baja desde la historia.
              </p>
            )}
            {!deBaja && !equipo.sitio_code && (
              <p className="mt-1 text-sm text-muted-foreground">
                Sin ubicar: se dio de alta o se retiró sin decir a dónde fue.
                «Cambiar ubicación o estado» registra dónde está y qué hace ahí.
              </p>
            )}
            {puedeEditar && catalogo && instrumentos && !deBaja && (
              <div className="mt-2 flex flex-wrap gap-2 border-t border-border pt-3 pb-1">
                <CambiarEstado
                  instrumento={equipo}
                  instrumentos={instrumentos}
                  catalogo={catalogo}
                  onRegistrado={recargar}
                />
                <RegistrarMantenimiento
                  catalogo={catalogo}
                  instrumentos={instrumentos}
                  repuestos={repuestos}
                  instrumento={equipo}
                  onRegistrado={recargar}
                  boton="ficha"
                />
                <DarDeBaja instrumento={equipo} onRegistrado={recargar} />
              </div>
            )}
          </Tarjeta>

          <Tarjeta titulo="Datos del equipo" icono={Info}>
            <dl className="divide-y divide-border">
              <Dato termino="Marca">{equipo.marca}</Dato>
              <Dato termino="Modelo">{equipo.modelo}</Dato>
              <Dato termino="Número de serie">
                <span className="font-mono">{equipo.serie}</span>
              </Dato>
              <Dato termino="Clase">
                {nombreClase}
                {!equipo.mide && (
                  <span className="font-normal text-muted-foreground">
                    {" "}
                    · no mide: en una estación está en uso, no midiendo
                  </span>
                )}
              </Dato>
              <Dato termino="Límite de detección">
                {limite ? (
                  <div className="space-y-0.5">
                    <div>{limite}</div>
                    {equipo.limite_deteccion_fuente && (
                      <div className="text-xs font-normal text-muted-foreground">
                        {equipo.limite_deteccion_fuente}
                      </div>
                    )}
                  </div>
                ) : (
                  <span className="font-normal text-muted-foreground">
                    Sin dato del manual
                  </span>
                )}
              </Dato>
              <Dato termino="Rango operativo">{textoRango(equipo) ?? "—"}</Dato>
            </dl>
          </Tarjeta>
        </div>
      )}

      {movimientos && movimientos.length > 0 && (
        <section className="space-y-2">
          <h2 className="flex items-center gap-2 text-base font-semibold text-primary">
            <History className="h-4 w-4 text-primary/60" aria-hidden />
            Historia
            <span className="text-xs font-normal text-muted-foreground">
              Horas de Buenos Aires
            </span>
          </h2>
          <TablaMovimientos
            movimientos={movimientos}
            nombres={nombres}
            puedeEditar={puedeEditar}
            conEquipo={false}
            recorrido={recorridoDelEquipo(movimientos, nombres)}
            mantenimientos={mantenimientos}
            onAnulado={recargar}
          />
        </section>
      )}
    </MarcoInventario>
  );
}
