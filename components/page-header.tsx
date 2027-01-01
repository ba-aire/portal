import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

interface PageHeaderProps {
  title: string;
  description?: ReactNode;
  /**
   * Controles que van en la fila del título, contra el margen derecho (el
   * selector de índice del ICA). La bajada queda debajo de los dos.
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
   * Las acciones quedan siempre en la fila del título, arriba a la derecha, y
   * el título se parte en renglones si hace falta. Para botones chicos (el
   * inventario: Actualizar y «Dar de alta»): en un teléfono, partidos debajo
   * del título quedaban solos en un renglón, entre el título y su bajada. Sin
   * esto, como en el ICA, las acciones anchas bajan debajo del título.
   */
  accionesAlLado?: boolean;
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
  accionesAlLado = false,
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
  const titulo =
    insignia || accionesAlLado ? (
      // min-h-8: el alto de los botones de al lado, para que un título de un
      // renglón quede centrado con ellos.
      <div
        className={cn(
          "flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1",
          accionesAlLado && "min-h-8 flex-1",
        )}
      >
        {h1}
        {insignia}
      </div>
    ) : (
      h1
    );
  return (
    <header className={cn("flex flex-col gap-1", className)}>
      {acciones && accionesAlLado ? (
        <div className="flex items-start justify-between gap-x-3">
          {titulo}
          <div className="shrink-0">{acciones}</div>
        </div>
      ) : acciones ? (
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
          {titulo}
          {acciones}
        </div>
      ) : (
        titulo
      )}
      {description && (
        <p className={cn("text-primary/70", ESCALA_BAJADA)}>{description}</p>
      )}
    </header>
  );
}
