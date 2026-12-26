"use client";

import { Wrench } from "lucide-react";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type {
  CatalogoInventario,
  Instrumento,
  SalidaPedido,
  Sitio,
} from "@/lib/inventario/models";
import { nombreAparato } from "@/lib/inventario/presentacion";
import type { Repuesto } from "@/lib/inventario/repuestos/models";
import type { MantenimientoConAsientos } from "@/lib/mantenimiento/models";
import {
  pendientesDe,
  type Resolucion,
} from "@/lib/mantenimiento/presentacion";
import {
  type FilaRepuesto,
  LineasRepuestos,
} from "../../mantenimiento/components/lineas-repuestos";
import { ResolucionPendientes } from "../../mantenimiento/components/resolucion-pendientes";

const CAJA =
  "grid gap-3 rounded-md border border-primary/20 bg-primary/[0.03] p-3 sm:col-span-2 sm:grid-cols-2";
const AREA =
  "min-h-16 rounded-md border border-input bg-white px-3 py-2 text-sm";

/** Lo que se escribe del mantenimiento que abre una salida. */
export type Salida = {
  abrir: boolean;
  tipo: SalidaPedido["tipo"] | "";
  descripcion: string;
  remito: string;
  filas: FilaRepuesto[];
};

export const salidaInicial = (): Salida => ({
  abrir: true,
  tipo: "correctivo",
  descripcion: "",
  remito: "",
  filas: [],
});

/**
 * Pasar a mantenimiento abre un mantenimiento (data V34): de qué tipo, qué
 * falla o qué se le hace, el remito y los repuestos que se lleva el service o
 * que se usan al sacarlo. Los llevados pasan del sitio de donde salen al del
 * mantenimiento y quedan pendientes hasta la vuelta.
 */
export function SeccionSalida({
  valor,
  onCambio,
  catalogo,
  repuestos,
  sitios,
  sitioDestino,
}: {
  valor: Salida;
  onCambio: (s: Salida) => void;
  catalogo: CatalogoInventario;
  repuestos: Repuesto[];
  sitios: Sitio[];
  /** El laboratorio o el service: a donde van los llevados. */
  sitioDestino: string;
}) {
  const cambiar = (c: Partial<Salida>) => onCambio({ ...valor, ...c });
  const tipos = catalogo.tipos_mantenimiento.filter(
    (t) => t.de_equipo && !t.instantaneo,
  );
  const elegido = tipos.find((t) => t.tipo === valor.tipo);

  return (
    <fieldset className={CAJA}>
      <legend className="sr-only">Mantenimiento</legend>
      <label
        htmlFor="salida-abrir"
        className="flex items-center gap-2 text-sm font-medium text-primary sm:col-span-2"
      >
        <Checkbox
          id="salida-abrir"
          checked={valor.abrir}
          onCheckedChange={(v) => cambiar({ abrir: v === true })}
        />
        <Wrench className="h-4 w-4 text-primary/60" aria-hidden />
        Registrar el mantenimiento que se le hace
      </label>
      {!valor.abrir && (
        <p className="text-xs text-muted-foreground sm:col-span-2">
          Sin mantenimiento, el equipo queda en mantenimiento pero no se sabe
          qué se le hace: se puede registrar después desde En service.
        </p>
      )}
      {valor.abrir && (
        <>
          <div className="grid gap-1.5">
            <Label htmlFor="salida-tipo">Tipo</Label>
            <Select
              value={valor.tipo}
              onValueChange={(v) => cambiar({ tipo: v as Salida["tipo"] })}
            >
              <SelectTrigger id="salida-tipo" className="bg-white">
                <SelectValue placeholder="Elegir el tipo" />
              </SelectTrigger>
              <SelectContent>
                {tipos.map((t) => (
                  <SelectItem key={t.tipo} value={t.tipo}>
                    {t.nombre}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {elegido && (
              <p className="text-xs text-muted-foreground">
                {elegido.descripcion}
              </p>
            )}
          </div>
          <div className="grid gap-1.5 self-start">
            <Label htmlFor="salida-remito">Remito u orden (si hay)</Label>
            <Input
              id="salida-remito"
              className="bg-white"
              value={valor.remito}
              onChange={(e) => cambiar({ remito: e.target.value })}
            />
          </div>
          <div className="grid gap-1.5 sm:col-span-2">
            <Label htmlFor="salida-descripcion">
              Qué falla o qué se le hace
            </Label>
            <textarea
              id="salida-descripcion"
              className={AREA}
              value={valor.descripcion}
              onChange={(e) => cambiar({ descripcion: e.target.value })}
              placeholder="Al menos 10 caracteres"
            />
          </div>
          <div className="grid gap-1.5 sm:col-span-2">
            <span className="text-sm font-medium">Repuestos</span>
            <p className="text-xs text-muted-foreground">
              «Se lleva»: pasa al sitio del mantenimiento y queda pendiente
              hasta la vuelta, donde se dice si se usó o volvió. «Se usó»: baja
              el stock ahora.
            </p>
            <LineasRepuestos
              id="salida-repuestos"
              filas={valor.filas}
              onCambio={(filas) => cambiar({ filas })}
              repuestos={repuestos}
              sitios={sitios}
              acciones={["llevar", "consumo"]}
              sitioDelMantenimiento={sitioDestino || null}
            />
          </div>
        </>
      )}
    </fieldset>
  );
}

/** Lo que se escribe del cierre en la vuelta. */
export type Vuelta = {
  cerrar: boolean;
  trabajo: string;
  realizadoPor: string;
  resolucion: Record<number, Resolucion | undefined>;
};

/**
 * Volver de mantenimiento cierra el mantenimiento abierto: qué se hizo,
 * quién, y qué pasó con lo que se llevó (se usó o volvió, y a dónde). Se
 * puede dejar abierto: el equipo volvió pero el trabajo sigue (falta el
 * informe, por ejemplo); se cierra después desde su ficha.
 */
export function SeccionVuelta({
  valor,
  onCambio,
  mantenimiento,
  sitios,
}: {
  valor: Vuelta;
  onCambio: (v: Vuelta) => void;
  mantenimiento: MantenimientoConAsientos | null;
  sitios: Sitio[];
}) {
  const cambiar = (c: Partial<Vuelta>) => onCambio({ ...valor, ...c });
  if (!mantenimiento) {
    return (
      <p className="text-sm text-muted-foreground sm:col-span-2">
        Leyendo el mantenimiento abierto…
      </p>
    );
  }
  const pendientes = pendientesDe(mantenimiento.repuestos);
  const id = mantenimiento.mantenimiento_id;

  return (
    <fieldset className={CAJA}>
      <legend className="sr-only">Cierre del mantenimiento</legend>
      <label
        htmlFor="vuelta-cerrar"
        className="flex items-start gap-2 text-sm font-medium text-primary sm:col-span-2"
      >
        <Checkbox
          id="vuelta-cerrar"
          className="mt-0.5"
          checked={valor.cerrar}
          onCheckedChange={(v) => cambiar({ cerrar: v === true })}
        />
        <span>
          Cerrar el mantenimiento #{id}
          <span className="block text-xs font-normal text-muted-foreground">
            {mantenimiento.tipo_nombre}: {mantenimiento.descripcion}
          </span>
        </span>
      </label>
      {!valor.cerrar && (
        <p className="text-xs text-muted-foreground sm:col-span-2">
          Queda abierto: se cierra después desde su ficha, en Mantenimiento.
        </p>
      )}
      {valor.cerrar && (
        <>
          <div className="grid gap-1.5 sm:col-span-2">
            <Label htmlFor="vuelta-trabajo">Qué se hizo</Label>
            <textarea
              id="vuelta-trabajo"
              className={AREA}
              value={valor.trabajo}
              onChange={(e) => cambiar({ trabajo: e.target.value })}
              placeholder="El trabajo, según el informe del service o del laboratorio"
            />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="vuelta-realizado">Quién lo hizo</Label>
            <Input
              id="vuelta-realizado"
              className="bg-white"
              value={valor.realizadoPor}
              onChange={(e) => cambiar({ realizadoPor: e.target.value })}
            />
          </div>
          {pendientes.length > 0 && (
            <div className="grid gap-1.5 sm:col-span-2">
              <span className="text-sm font-medium">Lo que se llevó</span>
              <p className="text-xs text-muted-foreground">
                No se cierra con repuestos sin resolver: de cada uno, cuántos se
                usaron y cuántos volvieron.
              </p>
              <ResolucionPendientes
                pendientes={pendientes}
                resolucion={valor.resolucion}
                onCambio={(resolucion) => cambiar({ resolucion })}
                sitios={sitios}
                sitioDelMantenimiento={mantenimiento.sitio_code}
              />
            </div>
          )}
        </>
      )}
    </fieldset>
  );
}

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
