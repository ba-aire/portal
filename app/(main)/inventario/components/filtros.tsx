"use client";

import { Search } from "lucide-react";
import type { ReactNode } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

// Los filtros de las vistas del inventario. Todos filtran en el navegador: son
// decenas de equipos, no hace falta ir a la base por cada tecla.

export const TODAS = "__todas__";

export function FilaFiltros({ children }: { children: ReactNode }) {
  return <div className="flex flex-wrap items-end gap-3">{children}</div>;
}

/**
 * Filtros que bajan juntos cuando la fila no entra (qué es, dónde y cómo
 * está): en una notebook quedan dos filas parejas en vez de un filtro suelto
 * en la segunda (BAIRE-153, como Datos en BAIRE-151).
 */
export function GrupoFiltros({ children }: { children: ReactNode }) {
  return <div className="flex flex-wrap items-end gap-3">{children}</div>;
}

export function Buscador({
  id,
  valor,
  onCambio,
  placeholder = "Marca, modelo o número de serie",
}: {
  id: string;
  valor: string;
  onCambio: (v: string) => void;
  placeholder?: string;
}) {
  return (
    <div className="grid gap-1.5">
      <Label htmlFor={id}>Buscar</Label>
      <div className="relative">
        <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
        <Input
          id={id}
          type="search"
          value={valor}
          onChange={(e) => onCambio(e.target.value)}
          placeholder={placeholder}
          className="w-64 bg-white pl-8"
        />
      </div>
    </div>
  );
}

export function Selector({
  id,
  etiqueta,
  valor,
  onCambio,
  opciones,
  todas = "Todas",
  ancho = "w-48",
}: {
  id: string;
  etiqueta: string;
  valor: string;
  onCambio: (v: string) => void;
  opciones: { valor: string; texto: string }[];
  /** El texto de "sin filtro"; null si el selector no lo ofrece. */
  todas?: string | null;
  ancho?: string;
}) {
  return (
    <div className="grid gap-1.5">
      <Label htmlFor={id}>{etiqueta}</Label>
      <Select value={valor} onValueChange={onCambio}>
        <SelectTrigger id={id} className={`${ancho} bg-white`}>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {todas !== null && <SelectItem value={TODAS}>{todas}</SelectItem>}
          {opciones.map((o) => (
            <SelectItem key={o.valor} value={o.valor}>
              {o.texto}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
