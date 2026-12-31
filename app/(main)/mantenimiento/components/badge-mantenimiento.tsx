import { Badge } from "@/components/ui/badge";
import type { EstadoMantenimiento } from "@/lib/mantenimiento/models";
import { ETIQUETA_ESTADO } from "@/lib/mantenimiento/presentacion";

// Abierto en naranja, como «En mantenimiento» en los equipos: algo está en curso.
// Cerrado, neutro: es lo normal. Anulado, apagado. El texto lo dice: el color
// solo ayuda a escanear.
const ESTILO: Record<EstadoMantenimiento, string> = {
  abierto: "border-aviso-borde bg-aviso-suave text-aviso-fuerte",
  cerrado: "border-primary/20 bg-white text-primary",
  anulado: "border-muted-foreground/30 bg-muted text-muted-foreground",
};

export function BadgeMantenimiento({
  estado,
}: {
  estado: EstadoMantenimiento;
}) {
  return (
    <Badge variant="outline" className={ESTILO[estado]}>
      {ETIQUETA_ESTADO[estado]}
    </Badge>
  );
}
