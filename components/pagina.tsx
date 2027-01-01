import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * Las dos partes de una página (BAIRE-184, BAIRE-185): el encabezado, sobre el
 * fondo, y una hoja gris lisa de borde a borde, hasta abajo, con el contenido.
 * Los márgenes de la hoja son los de la página: lo que lleva queda alineado con
 * el título. Las usan `Pagina`, el marco del inventario y la estación en vivo;
 * el ICA no, el mapa ocupa todo debajo del título.
 */
export const MARGEN_ENCABEZADO = "shrink-0 px-4 pt-4 md:px-6 md:pt-6";
export const HOJA =
  "rounded-t-2xl border-t border-border bg-hoja p-4 md:px-6 md:pb-6 md:pt-5";

/** Una página con su encabezado y el contenido en la hoja. */
export function Pagina({
  encabezado,
  children,
}: {
  encabezado: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-1 flex-col">
      <div className={cn(MARGEN_ENCABEZADO, "pb-4")}>{encabezado}</div>
      <div className={cn(HOJA, "flex-1 space-y-6")}>{children}</div>
    </div>
  );
}
