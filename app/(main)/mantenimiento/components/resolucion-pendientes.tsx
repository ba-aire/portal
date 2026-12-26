"use client";

import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { Sitio } from "@/lib/inventario/models";
import { conUnidad } from "@/lib/inventario/repuestos/presentacion";
import type { RepuestoDelMantenimiento } from "@/lib/mantenimiento/models";
import type { Resolucion } from "@/lib/mantenimiento/presentacion";

const numero = (s: string) => {
  const n = Number(s.replace(",", "."));
  return Number.isFinite(n) && n >= 0 ? n : 0;
};

/**
 * Lo que se llevó el service o el laboratorio y todavía no se resolvió: de
 * cada repuesto, cuántos se usaron y cuántos volvieron, y a dónde. La base no
 * cierra el mantenimiento mientras quede algo sin resolver.
 */
export function ResolucionPendientes({
  pendientes,
  resolucion,
  onCambio,
  sitios,
  sitioDelMantenimiento,
}: {
  pendientes: RepuestoDelMantenimiento[];
  resolucion: Record<number, Resolucion | undefined>;
  onCambio: (r: Record<number, Resolucion | undefined>) => void;
  /** Los sitios activos, a donde puede volver. */
  sitios: Sitio[];
  sitioDelMantenimiento: string;
}) {
  const cambiar = (id: number, cambio: Partial<Resolucion>) => {
    const actual = resolucion[id] ?? { usados: 0, devueltos: 0, sitio: "" };
    onCambio({ ...resolucion, [id]: { ...actual, ...cambio } });
  };
  const destinos = sitios.filter((s) => s.sitio_code !== sitioDelMantenimiento);

  return (
    <div className="grid gap-2">
      {pendientes.map((r) => {
        const x = resolucion[r.repuesto_id] ?? {
          usados: 0,
          devueltos: 0,
          sitio: "",
        };
        return (
          <fieldset
            key={r.repuesto_id}
            className="grid gap-2 rounded-md border border-border p-2 sm:grid-cols-[minmax(0,1fr)_5rem_5rem_minmax(0,10rem)] sm:items-end"
          >
            <legend className="sr-only">
              {r.descripcion} {r.marca} {r.numero_parte}
            </legend>
            <div className="text-sm">
              <div className="font-medium text-primary">{r.descripcion}</div>
              <div className="text-xs text-muted-foreground">
                {r.marca} <span className="font-mono">{r.numero_parte}</span> ·
                se llevaron {conUnidad(r.pendientes, r.unidad)}
              </div>
            </div>
            <label
              htmlFor={`usados-${r.repuesto_id}`}
              className="grid gap-1 text-xs text-muted-foreground"
            >
              Se usaron
              <Input
                id={`usados-${r.repuesto_id}`}
                inputMode="decimal"
                className="h-8 bg-white text-[13px]"
                value={String(x.usados)}
                onChange={(e) =>
                  cambiar(r.repuesto_id, { usados: numero(e.target.value) })
                }
              />
            </label>
            <label
              htmlFor={`devueltos-${r.repuesto_id}`}
              className="grid gap-1 text-xs text-muted-foreground"
            >
              Volvieron
              <Input
                id={`devueltos-${r.repuesto_id}`}
                inputMode="decimal"
                className="h-8 bg-white text-[13px]"
                value={String(x.devueltos)}
                onChange={(e) =>
                  cambiar(r.repuesto_id, { devueltos: numero(e.target.value) })
                }
              />
            </label>
            <div className="grid gap-1 text-xs text-muted-foreground">
              <span id={`vuelve-${r.repuesto_id}`}>A dónde volvieron</span>
              <Select
                value={x.sitio}
                onValueChange={(v) => cambiar(r.repuesto_id, { sitio: v })}
                disabled={x.devueltos <= 0}
              >
                <SelectTrigger
                  aria-labelledby={`vuelve-${r.repuesto_id}`}
                  className="h-8 bg-white text-[13px]"
                >
                  <SelectValue placeholder="—" />
                </SelectTrigger>
                <SelectContent>
                  {destinos.map((s) => (
                    <SelectItem key={s.sitio_code} value={s.sitio_code}>
                      {s.tipo === "cabina" ? `Estación ${s.nombre}` : s.nombre}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </fieldset>
        );
      })}
    </div>
  );
}
