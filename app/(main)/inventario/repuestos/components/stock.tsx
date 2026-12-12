import { Badge } from "@/components/ui/badge";
import type { Repuesto } from "@/lib/inventario/repuestos/models";
import {
  conUnidad,
  formatearCantidad,
} from "@/lib/inventario/repuestos/presentacion";

/** «Sin stock», en gris: un repuesto del catálogo que hoy no está en ningún sitio. */
export function BadgeSinStock() {
  return (
    <Badge
      variant="outline"
      className="border-muted-foreground/30 bg-muted text-muted-foreground"
    >
      Sin stock
    </Badge>
  );
}

/**
 * El total y, debajo, cuánto hay en cada sitio: «5 rollos / La Boca 2 · CIFA 3».
 */
export function StockResumido({ repuesto }: { repuesto: Repuesto }) {
  if (repuesto.cantidad_total <= 0) return <BadgeSinStock />;
  return (
    <div className="space-y-0.5">
      <div className="whitespace-nowrap font-medium tabular-nums text-primary">
        {conUnidad(repuesto.cantidad_total, repuesto.unidad)}
      </div>
      <div className="text-xs text-muted-foreground">
        {repuesto.stock.map((s, i) => (
          <span key={s.sitio_code} className="whitespace-nowrap">
            {i > 0 && " · "}
            {s.sitio_nombre}{" "}
            <span className="tabular-nums text-foreground">
              {formatearCantidad(s.cantidad)}
            </span>
          </span>
        ))}
      </div>
    </div>
  );
}

/** «THERMO 42i, THERMO 43i», o «Genérico» si sirve en cualquier equipo. */
export function SirvePara({ repuesto }: { repuesto: Repuesto }) {
  if (repuesto.modelos.length === 0) {
    return <span className="text-muted-foreground">Genérico</span>;
  }
  return <span>{repuesto.modelos.join(", ")}</span>;
}
