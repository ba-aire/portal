import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { CatalogoInventario, Instrumento } from "@/lib/inventario/models";
import { nombreAparato } from "@/lib/inventario/presentacion";

/**
 * Los equipos en que se puede montar una bomba (data V34): los que miden y
 * están en una estación. El que ya tiene otra bomba se ofrece igual, con la
 * suya: la base dice que antes hay que pasarla a otro estado.
 */
export function equiposParaBomba(
  instrumentos: Instrumento[],
  catalogo: CatalogoInventario,
  bomba: Instrumento,
): Instrumento[] {
  const cabinas = new Set(
    catalogo.sitios.filter((s) => s.tipo === "cabina").map((s) => s.sitio_code),
  );
  return instrumentos
    .filter(
      (i) =>
        i.mide &&
        i.estado !== "de_baja" &&
        i.sitio_code !== null &&
        cabinas.has(i.sitio_code) &&
        i.instrument_id !== bomba.instrument_id,
    )
    .sort(
      (a, b) =>
        (a.sitio_nombre ?? "").localeCompare(b.sitio_nombre ?? "") ||
        nombreAparato(a).localeCompare(nombreAparato(b)),
    );
}

export function CampoHuesped({
  equipos,
  valor,
  onCambio,
  bomba,
}: {
  equipos: Instrumento[];
  valor: string;
  onCambio: (v: string) => void;
  bomba: Instrumento;
}) {
  return (
    <div className="grid gap-1.5 sm:col-span-2">
      <Label htmlFor="estado-huesped">Equipo donde se monta</Label>
      <Select value={valor} onValueChange={onCambio}>
        <SelectTrigger id="estado-huesped">
          <SelectValue placeholder="Elegir el equipo" />
        </SelectTrigger>
        <SelectContent>
          {equipos.map((i) => (
            <SelectItem key={i.instrument_id} value={String(i.instrument_id)}>
              {nombreAparato(i)} — {i.sitio_nombre}
              {i.bomba_id !== null &&
                i.bomba_id !== bomba.instrument_id &&
                ` (ya tiene la ${i.bomba})`}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <p className="text-xs text-muted-foreground">
        La bomba queda en la estación del equipo y lo sigue si se muda.
      </p>
    </div>
  );
}
