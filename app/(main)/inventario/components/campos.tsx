"use client";

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { CatalogoInventario, Sitio } from "@/lib/inventario/models";
import { nombreEquipo } from "@/lib/revision/presentacion";

// Los campos que comparten el alta y los movimientos.

/** Cabina y equipo (la measurement: qué tabla de bronze alimenta). */
export function CamposLugar({
  catalogo,
  estacion,
  measurement,
  onEstacion,
  onMeasurement,
  prefijo,
}: {
  catalogo: CatalogoInventario;
  estacion: string;
  measurement: string;
  onEstacion: (v: string) => void;
  onMeasurement: (v: string) => void;
  prefijo: string;
}) {
  return (
    <>
      <div className="grid gap-1.5">
        <Label htmlFor={`${prefijo}-estacion`}>Estación</Label>
        <Select value={estacion} onValueChange={onEstacion}>
          <SelectTrigger id={`${prefijo}-estacion`}>
            <SelectValue placeholder="Elegir" />
          </SelectTrigger>
          <SelectContent>
            {catalogo.estaciones.map((e) => (
              <SelectItem key={e.station_code} value={e.station_code}>
                {e.station_name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className="grid gap-1.5">
        <Label htmlFor={`${prefijo}-equipo`}>Mide</Label>
        <Select value={measurement} onValueChange={onMeasurement}>
          <SelectTrigger id={`${prefijo}-equipo`}>
            <SelectValue placeholder="Elegir" />
          </SelectTrigger>
          <SelectContent>
            {catalogo.measurements.map((m) => (
              <SelectItem key={m} value={m}>
                {nombreEquipo(m)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
    </>
  );
}

/**
 * A qué sitio va: las cabinas, el depósito, el laboratorio, el service. Los
 * agrupa por tipo, en el orden del catálogo.
 */
export function CampoSitio({
  id,
  sitios,
  valor,
  onCambio,
  etiqueta = "A dónde va",
}: {
  id: string;
  sitios: Sitio[];
  valor: string;
  onCambio: (v: string) => void;
  etiqueta?: string;
}) {
  return (
    <div className="grid gap-1.5">
      <Label htmlFor={id}>{etiqueta}</Label>
      <Select value={valor} onValueChange={onCambio}>
        <SelectTrigger id={id}>
          <SelectValue placeholder="Elegir" />
        </SelectTrigger>
        <SelectContent>
          {sitios.map((s) => (
            <SelectItem key={s.sitio_code} value={s.sitio_code}>
              {s.tipo === "cabina" ? `Estación ${s.nombre}` : s.nombre}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}

/** La fecha y hora del hecho, en hora de Buenos Aires. */
export function CampoInstante({
  id,
  valor,
  onCambio,
  etiqueta = "Fecha y hora (Buenos Aires)",
}: {
  id: string;
  valor: string;
  onCambio: (v: string) => void;
  etiqueta?: string;
}) {
  return (
    <div className="grid gap-1.5">
      <Label htmlFor={id}>{etiqueta}</Label>
      <Input
        id={id}
        type="datetime-local"
        step={60}
        value={valor}
        onChange={(e) => onCambio(e.target.value)}
      />
    </div>
  );
}

/** El motivo, obligatorio en todo lo que se registra. */
export function CampoMotivo({
  id,
  valor,
  onCambio,
  ayuda,
}: {
  id: string;
  valor: string;
  onCambio: (v: string) => void;
  ayuda: string;
}) {
  return (
    <div className="grid gap-1.5 sm:col-span-2">
      <Label htmlFor={id}>Motivo</Label>
      <textarea
        id={id}
        className="min-h-20 rounded-md border border-input px-3 py-2 text-sm"
        placeholder={ayuda}
        value={valor}
        onChange={(e) => onCambio(e.target.value)}
      />
    </div>
  );
}
