import { Checkbox } from "@/components/ui/checkbox";
import type { Cilindro } from "@/lib/inventario/cilindros/models";
import { ESTADO_BAJA, type Instrumento } from "@/lib/inventario/models";
import { nombreAparato } from "@/lib/inventario/presentacion";

/** Con qué se hizo: los ids de los equipos y de los cilindros. */
export type Patrones = { equipos: number[]; cilindros: number[] };
export const SIN_PATRONES: Patrones = { equipos: [], cilindros: [] };

const alternar = (lista: number[], id: number, si: boolean) =>
  si ? [...lista, id] : lista.filter((x) => x !== id);

/** El calibrador o el generador de aire cero, y los cilindros, de una calibración. */
export function CampoPatrones({
  instrumentos,
  cilindros,
  valor,
  onCambio,
}: {
  instrumentos: Instrumento[];
  cilindros: Cilindro[];
  valor: Patrones;
  onCambio: (p: Patrones) => void;
}) {
  const calibradores = instrumentos.filter(
    (i) =>
      (i.clase === "calibrador" || i.clase === "generador_cero") &&
      i.estado !== ESTADO_BAJA,
  );
  return (
    <fieldset className="grid gap-2 rounded-md border border-border p-3 sm:col-span-2">
      <legend className="px-1 text-sm font-medium">Con qué se hizo</legend>
      <p className="text-xs text-muted-foreground">
        El calibrador o el generador de aire cero, y los cilindros de gas
        patrón.
      </p>
      <div className="grid gap-1 sm:grid-cols-2">
        {calibradores.map((c) => (
          <label
            key={c.instrument_id}
            htmlFor={`patron-equipo-${c.instrument_id}`}
            className="flex items-center gap-2 text-sm"
          >
            <Checkbox
              id={`patron-equipo-${c.instrument_id}`}
              checked={valor.equipos.includes(c.instrument_id)}
              onCheckedChange={(v) =>
                onCambio({
                  ...valor,
                  equipos: alternar(valor.equipos, c.instrument_id, v === true),
                })
              }
            />
            {nombreAparato(c)}
          </label>
        ))}
        {cilindros
          .filter((c) => !c.de_baja)
          .map((c) => (
            <label
              key={c.cilindro_id}
              htmlFor={`patron-cilindro-${c.cilindro_id}`}
              className="flex items-center gap-2 text-sm"
            >
              <Checkbox
                id={`patron-cilindro-${c.cilindro_id}`}
                checked={valor.cilindros.includes(c.cilindro_id)}
                onCheckedChange={(v) =>
                  onCambio({
                    ...valor,
                    cilindros: alternar(
                      valor.cilindros,
                      c.cilindro_id,
                      v === true,
                    ),
                  })
                }
              />
              Cilindro {c.numero_cilindro} · {c.gas}
              {c.vencido && (
                <span className="text-xs text-red-700">(vencido)</span>
              )}
            </label>
          ))}
      </div>
    </fieldset>
  );
}
