import { type LucideIcon, SearchX } from "lucide-react";
import { ESCALA_ESTADO } from "@/components/page-header";
import { cn } from "@/lib/utils";

// Lo que se ve cuando la consulta no trajo nada. Texto en azul (no amarillo:
// no llega al contraste mínimo sobre el lienzo claro) y una sugerencia de qué
// cambiar.
export function SinDatos({
  titulo = "No se encontraron datos",
  sugerencia = "Probá con otro rango de fechas, otra estación u otro contaminante.",
}: {
  titulo?: string;
  sugerencia?: string;
}) {
  return (
    <div
      role="status"
      className="w-full h-full flex flex-col items-center justify-center text-center py-10"
    >
      <div className="p-6 bg-secondary/30 rounded-full mb-6">
        <SearchX className="w-14 h-14 text-primary" aria-hidden />
      </div>
      <p className={cn("font-bold text-primary mb-2", ESCALA_ESTADO)}>
        {titulo}
      </p>
      <p className="text-primary/70 max-w-md">{sugerencia}</p>
    </div>
  );
}

/**
 * Antes de la primera consulta: qué hacer, en vez de una ilustración genérica
 * (era una imagen de stock de 450 px, con «No hay datos» como texto
 * alternativo, que además era lo más pesado de la página).
 */
export function EmpezarConsulta({
  icono: Icono,
  titulo,
  texto,
}: {
  icono: LucideIcon;
  titulo: string;
  texto: string;
}) {
  return (
    <div className="flex w-full flex-col items-center justify-center rounded-lg border border-dashed border-primary/25 px-6 py-14 text-center">
      <div className="mb-4 rounded-full bg-secondary/30 p-4">
        <Icono className="h-8 w-8 text-primary" aria-hidden />
      </div>
      <p className={cn("mb-1 font-semibold text-primary", ESCALA_ESTADO)}>
        {titulo}
      </p>
      <p className="max-w-md text-sm text-primary/70">{texto}</p>
    </div>
  );
}
