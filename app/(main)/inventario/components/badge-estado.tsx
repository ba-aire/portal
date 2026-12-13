import { Badge } from "@/components/ui/badge";
import type { CatalogoInventario } from "@/lib/inventario/models";
import { textoEstado } from "@/lib/inventario/presentacion";

// El estado deducido (data V32): midiendo en verde, a prueba en celeste, en
// uso en verde azulado; lo que no está trabajando, en rojo (fuera de servicio)
// o ámbar (en mantenimiento); la baja, apagada. El texto dice el estado («Midiendo
// NOx»): el color solo ayuda a escanear. `operativo` aparece solo en los cambios
// de estado de antes de V32.
const ESTILO: Record<string, string> = {
  midiendo: "border-emerald-700/30 bg-emerald-50 text-emerald-800",
  operativo: "border-emerald-700/30 bg-emerald-50 text-emerald-800",
  en_prueba: "border-sky-700/30 bg-sky-50 text-sky-800",
  en_uso: "border-teal-700/30 bg-teal-50 text-teal-800",
  en_mantenimiento: "border-amber-700/30 bg-amber-50 text-amber-900",
  fuera_de_servicio: "border-red-700/30 bg-red-50 text-red-800",
  de_baja: "border-muted-foreground/30 bg-muted text-muted-foreground",
};

export function BadgeEstado({
  estado,
  measurement = null,
  catalogo,
}: {
  estado: string | null;
  /** El contaminante de su puesto: «Midiendo NOx», «A prueba (O3)». */
  measurement?: string | null;
  catalogo: CatalogoInventario | null;
}) {
  const texto = textoEstado({ estado, measurement }, catalogo ?? {});
  if (!estado || !texto) return <Badge variant="outline">Sin estado</Badge>;
  return (
    <Badge variant="outline" className={ESTILO[estado]}>
      {texto}
    </Badge>
  );
}
