import { Badge } from "@/components/ui/badge";
import type { CatalogoInventario } from "@/lib/inventario/models";
import { textoEstado } from "@/lib/inventario/presentacion";

// El estado deducido (data V32): midiendo en turquesa, a prueba en violeta
// (en celeste se confundía con un link), en uso en gris azulado; lo que no está
// trabajando, en rojo (fuera de servicio) o naranja (en mantenimiento); la baja,
// apagada. El texto dice el estado
// («Midiendo», «A prueba»), sin contaminante: el color solo ayuda a escanear. `operativo` aparece solo en los cambios
// de estado de antes de V32.
const ESTILO: Record<string, string> = {
  midiendo: "border-ok-borde bg-ok-suave text-ok-fuerte",
  operativo: "border-ok-borde bg-ok-suave text-ok-fuerte",
  en_prueba: "border-prueba-borde bg-prueba-suave text-prueba-fuerte",
  en_uso: "border-uso-borde bg-uso-suave text-uso-fuerte",
  en_mantenimiento: "border-aviso-borde bg-aviso-suave text-aviso-fuerte",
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
  const texto = textoEstado({ estado }, catalogo ?? {});
  if (!estado || !texto) return <Badge variant="outline">Sin estado</Badge>;
  return (
    <Badge variant="outline" className={ESTILO[estado]}>
      {texto}
    </Badge>
  );
}
