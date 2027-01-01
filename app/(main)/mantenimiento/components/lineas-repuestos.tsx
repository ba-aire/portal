"use client";

import { Plus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type {
  AccionRepuesto,
  LineaRepuesto,
  Sitio,
} from "@/lib/inventario/models";
import type { Repuesto } from "@/lib/inventario/repuestos/models";
import { conUnidad } from "@/lib/inventario/repuestos/presentacion";

/** Una fila del editor, con lo que se va escribiendo. */
export type FilaRepuesto = {
  clave: number;
  accion: AccionRepuesto;
  repuesto_id: number | null;
  cantidad: string;
  sitio: string;
};

export const ETIQUETA_ACCION: Record<AccionRepuesto, string> = {
  consumo: "Se usó",
  llevar: "Se lleva",
  devolver: "Vuelve",
};

/** De dónde sale (usar, llevar) o a dónde vuelve (devolver). */
const ETIQUETA_SITIO: Record<AccionRepuesto, string> = {
  consumo: "De",
  llevar: "De",
  devolver: "A",
};

let siguiente = 1;
export const filaNueva = (accion: AccionRepuesto): FilaRepuesto => ({
  clave: siguiente++,
  accion,
  repuesto_id: null,
  cantidad: "1",
  sitio: "",
});

const cantidadDe = (s: string) => Number(s.replace(",", "."));

/**
 * Lo que falta en las filas, o null. Las acciones cambian con el resto del
 * formulario: una fila «Se lleva» no va si al final el equipo no sale, y se
 * vuelve a preguntar en vez de descartarla (BAIRE-191).
 */
export function faltaEnFilas(
  filas: FilaRepuesto[],
  acciones: AccionRepuesto[],
): string | null {
  for (const f of filas) {
    if (!acciones.includes(f.accion))
      return `«${ETIQUETA_ACCION[f.accion]}» no corresponde acá: elegí qué pasó con ese repuesto, o quitá la fila.`;
    if (f.repuesto_id === null)
      return "Elegí el repuesto de cada fila, o quitá la fila.";
    const n = cantidadDe(f.cantidad);
    if (!Number.isFinite(n) || n <= 0)
      return "La cantidad de cada repuesto tiene que ser positiva.";
    if (!f.sitio) {
      return f.accion === "devolver"
        ? "Elegí a dónde vuelve cada repuesto."
        : "Elegí de dónde sale cada repuesto.";
    }
  }
  return null;
}

export function aLineas(filas: FilaRepuesto[]): LineaRepuesto[] {
  return filas
    .filter((f) => f.repuesto_id !== null)
    .map((f) => ({
      repuesto_id: f.repuesto_id as number,
      cantidad: cantidadDe(f.cantidad),
      accion: f.accion,
      sitio: f.sitio,
    }));
}

/**
 * Los repuestos de un mantenimiento, uno por fila: qué pasó (se usó, se lleva,
 * vuelve), cuál, cuántos y de dónde sale o a dónde vuelve. De dónde sale se
 * elige entre los sitios con stock (con cuánto hay); el saldo lo vuelve a
 * mirar la base. Lo que vuelve, vuelve desde el sitio del mantenimiento.
 */
export function LineasRepuestos({
  id,
  filas,
  onCambio,
  repuestos,
  sitios,
  acciones,
  sitioDelMantenimiento,
}: {
  id: string;
  filas: FilaRepuesto[];
  onCambio: (filas: FilaRepuesto[]) => void;
  /** El catálogo con el stock por sitio. */
  repuestos: Repuesto[];
  /** Los sitios activos: a donde puede volver algo. */
  sitios: Sitio[];
  acciones: AccionRepuesto[];
  /** Donde está el mantenimiento: lo llevado ya está ahí. */
  sitioDelMantenimiento?: string | null;
}) {
  const cambiar = (clave: number, cambio: Partial<FilaRepuesto>) =>
    onCambio(filas.map((f) => (f.clave === clave ? { ...f, ...cambio } : f)));
  const quitar = (clave: number) =>
    onCambio(filas.filter((f) => f.clave !== clave));

  return (
    <div className="grid gap-2">
      {filas.length === 0 && (
        <p className="text-xs text-muted-foreground">Ninguno.</p>
      )}
      {filas.map((f, n) => {
        const repuesto = repuestos.find((r) => r.repuesto_id === f.repuesto_id);
        // De dónde: los sitios con stock de ese repuesto, salvo el del
        // mantenimiento al llevar (ya está ahí). A dónde: cualquiera activo.
        const opcionesSitio =
          f.accion === "devolver"
            ? sitios
                .filter((s) => s.sitio_code !== sitioDelMantenimiento)
                .map((s) => ({
                  valor: s.sitio_code,
                  texto:
                    s.tipo === "cabina" ? `Estación ${s.nombre}` : s.nombre,
                }))
            : (repuesto?.stock ?? [])
                .filter(
                  (s) =>
                    s.cantidad > 0 &&
                    (f.accion !== "llevar" ||
                      s.sitio_code !== sitioDelMantenimiento),
                )
                .map((s) => ({
                  valor: s.sitio_code,
                  texto: `${s.sitio_tipo === "cabina" ? `Estación ${s.sitio_nombre}` : s.sitio_nombre} (${conUnidad(s.cantidad, repuesto?.unidad ?? "")})`,
                }));
        return (
          <fieldset
            key={f.clave}
            className="grid grid-cols-[minmax(0,1fr)_4.5rem_auto] sm:grid-cols-[6.5rem_minmax(0,1fr)_auto] items-center gap-2 rounded-md border border-border p-2"
          >
            <legend className="sr-only">Repuesto {n + 1}</legend>
            {acciones.length > 1 || !acciones.includes(f.accion) ? (
              <Select
                // Vacío si ya no corresponde: hay que elegir de nuevo.
                value={acciones.includes(f.accion) ? f.accion : ""}
                onValueChange={(v) =>
                  cambiar(f.clave, { accion: v as AccionRepuesto, sitio: "" })
                }
              >
                <SelectTrigger
                  aria-label="Qué pasó"
                  className="h-8 bg-white text-[13px]"
                >
                  <SelectValue placeholder="Elegir" />
                </SelectTrigger>
                <SelectContent>
                  {acciones.map((a) => (
                    <SelectItem key={a} value={a}>
                      {ETIQUETA_ACCION[a]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            ) : (
              <span className="flex h-8 items-center text-[13px] text-muted-foreground sm:px-2">
                {ETIQUETA_ACCION[f.accion]}
              </span>
            )}
            <Select
              value={f.repuesto_id === null ? "" : String(f.repuesto_id)}
              onValueChange={(v) => {
                const r = repuestos.find((x) => x.repuesto_id === Number(v));
                // Si hay stock en un solo sitio, queda elegido.
                const conStock = (r?.stock ?? []).filter((s) => s.cantidad > 0);
                cambiar(f.clave, {
                  repuesto_id: Number(v),
                  sitio:
                    f.accion !== "devolver" && conStock.length === 1
                      ? conStock[0].sitio_code
                      : f.accion === "devolver"
                        ? f.sitio
                        : "",
                });
              }}
            >
              <SelectTrigger
                id={n === 0 ? id : undefined}
                aria-label="Repuesto"
                title={
                  repuesto &&
                  `${repuesto.descripcion} · ${repuesto.marca} ${repuesto.numero_parte}`
                }
                className="col-span-3 h-8 min-w-0 bg-white text-[13px] sm:col-span-1 [&>span]:block [&>span]:truncate"
              >
                <SelectValue placeholder="Elegir el repuesto" />
              </SelectTrigger>
              <SelectContent>
                {repuestos.map((r) => (
                  <SelectItem key={r.repuesto_id} value={String(r.repuesto_id)}>
                    {r.descripcion} · {r.marca} {r.numero_parte}
                    {f.accion !== "devolver" &&
                      ` (${conUnidad(r.cantidad_total, r.unidad)})`}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Input
              aria-label="Cantidad"
              inputMode="decimal"
              className="col-start-2 row-start-1 h-8 bg-white text-[13px] sm:col-start-auto sm:row-start-auto"
              value={f.cantidad}
              onChange={(e) => cambiar(f.clave, { cantidad: e.target.value })}
            />
            <Select
              value={f.sitio}
              onValueChange={(v) => cambiar(f.clave, { sitio: v })}
            >
              <SelectTrigger
                aria-label={
                  f.accion === "devolver" ? "A dónde vuelve" : "De dónde sale"
                }
                className="col-span-3 h-8 min-w-0 justify-start sm:col-span-2 gap-1 bg-white text-[13px] [&>svg]:ml-auto"
              >
                <span className="shrink-0 text-muted-foreground">
                  {ETIQUETA_SITIO[f.accion]}:
                </span>
                <SelectValue placeholder="Elegir" />
              </SelectTrigger>
              <SelectContent>
                {opcionesSitio.length === 0 && (
                  <div className="px-2 py-1.5 text-[13px] text-muted-foreground">
                    {repuesto
                      ? "No hay stock en ningún sitio."
                      : "Elegí el repuesto."}
                  </div>
                )}
                {opcionesSitio.map((o) => (
                  <SelectItem key={o.valor} value={o.valor}>
                    {o.texto}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="col-start-3 row-start-1 w-8 px-0"
              onClick={() => quitar(f.clave)}
              aria-label={`Quitar el repuesto ${n + 1}`}
              title="Quitar"
            >
              <X className="h-4 w-4" />
            </Button>
          </fieldset>
        );
      })}
      <div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => onCambio([...filas, filaNueva(acciones[0])])}
        >
          <Plus className="h-3.5 w-3.5" />
          Agregar un repuesto
        </Button>
      </div>
    </div>
  );
}
