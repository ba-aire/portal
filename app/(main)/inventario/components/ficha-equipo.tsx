"use client";

import { type CatalogoInventario, ESTADO_BAJA } from "@/lib/inventario/models";
import { type NombreEquipo, tituloEquipo } from "@/lib/inventario/titulos";
import { cn } from "@/lib/utils";
import RegistrarMantenimiento from "../../mantenimiento/components/registrar-mantenimiento";
import { BadgeEstado } from "./badge-estado";
import CambiarEstado from "./cambiar-estado";
import DarDeBaja from "./dar-de-baja";
import DatosEquipo from "./datos-equipo";
import HistoriaEquipo from "./historia-equipo";
import MarcoInventario from "./marco";
import { useInventario } from "./use-inventario";

/**
 * La ficha de un equipo (BAIRE-189): su historia al centro, con sus
 * movimientos y sus mantenimientos juntos (data V34), y sus datos al costado. Es el lugar donde se van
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
  const deBaja = equipo?.estado === ESTADO_BAJA;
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
      volver={{ href: "/inventario/equipos", texto: "Volver a equipos" }}
      catalogo={catalogo}
      cargando={cargando}
      error={error}
      onReintentar={reintentar}
      acciones={
        equipo &&
        puedeEditar &&
        catalogo &&
        instrumentos &&
        !deBaja && (
          <>
            <DarDeBaja instrumento={equipo} onRegistrado={recargar} />
            <RegistrarMantenimiento
              catalogo={catalogo}
              instrumentos={instrumentos}
              repuestos={repuestos}
              instrumento={equipo}
              onRegistrado={recargar}
              boton="ficha"
            />
            <CambiarEstado
              instrumento={equipo}
              instrumentos={instrumentos}
              catalogo={catalogo}
              onRegistrado={recargar}
            />
          </>
        )
      }
    >
      {instrumentos && !equipo && !error && (
        <p className="text-sm text-muted-foreground">
          {movimientos && movimientos.length > 0
            ? "Este equipo ya no está en el inventario: su alta fue anulada. Abajo queda su historia."
            : "No hay ningún equipo con ese número."}
        </p>
      )}

      {/* Los datos van primero en el documento: en una pantalla angosta quedan
          arriba de la historia, y con lugar, en una columna a su derecha. */}
      <div
        className={cn(
          "grid items-start gap-4",
          equipo && "@min-[900px]/marco:grid-cols-[minmax(0,1fr)_300px]",
        )}
      >
        {equipo && (
          <div className="@min-[900px]/marco:order-last">
            <DatosEquipo
              equipo={equipo}
              mantenimientos={mantenimientos}
              catalogo={catalogo}
            />
          </div>
        )}
        {movimientos && movimientos.length > 0 && (
          <HistoriaEquipo
            movimientos={movimientos}
            mantenimientos={mantenimientos}
            catalogo={catalogo}
            puedeEditar={puedeEditar}
            onAnulado={recargar}
          />
        )}
      </div>
    </MarcoInventario>
  );
}
