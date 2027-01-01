import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

interface PageHeaderProps {
  title: string;
  description?: ReactNode;
  /**
   * Los botones de la página, arriba a la derecha, en la fila del título
   * (BAIRE-188). El principal va último, contra el borde; los demás, a su
   * izquierda. Los que usan los filtros van con ellos, no acá.
   */
  acciones?: ReactNode;
  /**
   * Junto al título, en su misma línea: el estado de lo que la página muestra
   * («Midiendo», «Vencido»), como el estado de un issue en GitHub.
   */
  insignia?: ReactNode;
  /**
   * `false` para un nombre propio (la ficha de un equipo: «Thermo 49iQ»): en
   * mayúsculas, un modelo o un número de parte cambian de significado.
   */
  mayusculas?: boolean;
  /**
   * `false` solo en el ICA: sus controles son anchos y, si no entran, bajan
   * debajo del título. En las demás páginas el botón no cambia de lugar: el
   * título se parte en renglones.
   */
  accionesAlLado?: boolean;
  /**
   * Las fichas tienen varios botones: en un marco de menos de 860 px no entran
   * junto al título y van debajo de la bajada, el principal primero.
   */
  variasAcciones?: boolean;
  className?: string;
}

/**
 * La escala del título y de la bajada según el ancho (BAIRE-87). En una
 * notebook la pantalla es baja y el título le comía altura al contenido, así
 * que achica hacia abajo:
 *
 *              título  bajada
 *   celular     20 px   14 px
 *   ≥640 px     22 px   15 px   (tablets y laptops: 1024, 1366, 1440)
 *   ≥1536 px    24 px   16 px   (monitores; el tamaño de antes)
 *
 * Exportadas para los títulos que no pasan por PageHeader (la estación en vivo).
 */
export const ESCALA_TITULO = "text-xl sm:text-[1.375rem]/7 2xl:text-2xl";
export const ESCALA_BAJADA = "text-sm sm:text-[0.9375rem]/6 2xl:text-base";

/**
 * Los títulos de un estado de la pantalla ("Cargando Datos", "Error de
 * conexión", "No se encontraron datos") y su mensaje. Van siempre un escalón
 * por debajo del título de la página: con 24 px fijos quedaban más grandes
 * que él en un celular y en una notebook.
 *
 *              estado  mensaje
 *   celular     18 px   16 px
 *   ≥640 px     20 px   18 px
 */
export const ESCALA_ESTADO = "text-lg sm:text-xl";
export const ESCALA_ESTADO_MENSAJE = "text-base sm:text-lg";

// El título de cada pantalla: un solo h1, en mayúsculas, y la bajada como
// párrafo (no como otro título), en peso normal: en seminegrita competía con
// el título. Ver la skill sirca-design.
export function PageHeader({
  title,
  description = null,
  acciones = null,
  insignia = null,
  mayusculas = true,
  accionesAlLado = true,
  variasAcciones = false,
  className,
}: PageHeaderProps) {
  const h1 = (
    <h1
      className={cn(
        "font-bold text-primary",
        mayusculas ? "uppercase tracking-wider" : "break-words",
        ESCALA_TITULO,
      )}
    >
      {title}
    </h1>
  );
  const bajada = description && (
    // Hasta 80 letras por renglón: de borde a borde, en un monitor grande, no
    // se lee y pasa por debajo de los botones.
    <p
      className={cn(
        "col-span-2 max-w-[80ch] text-pretty text-primary/70",
        ESCALA_BAJADA,
      )}
    >
      {description}
    </p>
  );
  if (!accionesAlLado) {
    return (
      <header className={cn("flex flex-col gap-1", className)}>
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
          {h1}
          {acciones}
        </div>
        {bajada}
      </header>
    );
  }
  return (
    <header
      className={cn(
        "grid grid-cols-[minmax(0,1fr)_auto] items-start gap-x-3 gap-y-1",
        className,
      )}
    >
      {/* min-h-8: el alto de los botones, también sin botones: el título queda a
          la misma altura en todas las páginas. */}
      <div
        className={cn(
          "flex min-h-8 min-w-0 flex-wrap items-center gap-x-3 gap-y-1",
          (!acciones || variasAcciones) && "col-span-2",
          variasAcciones && acciones && "@min-[860px]/marco:col-span-1",
        )}
      >
        {h1}
        {insignia}
      </div>
      {acciones && (
        <div
          className={cn(
            "flex items-center gap-2",
            variasAcciones &&
              "order-last col-span-2 mt-2 flex-row-reverse flex-wrap-reverse justify-end @min-[860px]/marco:order-none @min-[860px]/marco:col-span-1 @min-[860px]/marco:mt-0 @min-[860px]/marco:flex-row @min-[860px]/marco:flex-nowrap",
          )}
        >
          {acciones}
        </div>
      )}
      {bajada}
    </header>
  );
}
