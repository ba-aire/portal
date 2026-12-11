import { Badge } from "@/components/ui/badge";
import type { CatalogoInventario } from "@/lib/inventario/models";
import { nombreEstado } from "@/lib/inventario/presentacion";

// Operativo es lo normal y va sin color; lo que pide atención, en ámbar; la
// baja, apagada. El texto dice el estado: el color solo ayuda a escanear.
const ESTILO: Record<string, string> = {
  operativo: "border-emerald-700/30 bg-emerald-50 text-emerald-800",
  en_prueba: "border-sky-700/30 bg-sky-50 text-sky-800",
  en_mantenimiento: "border-amber-700/30 bg-amber-50 text-amber-900",
  fuera_de_servicio: "border-red-700/30 bg-red-50 text-red-800",
  de_baja: "border-muted-foreground/30 bg-muted text-muted-foreground",
};

export function BadgeEstado({
  estado,
  catalogo,
}: {
  estado: string | null;
  catalogo: CatalogoInventario | null;
}) {
  if (!estado) return <Badge variant="outline">Sin estado</Badge>;
  return (
    <Badge variant="outline" className={ESTILO[estado]}>
      {nombreEstado(estado, catalogo ?? {})}
    </Badge>
  );
}
