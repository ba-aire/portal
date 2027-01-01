import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import {
  fechaBuenosAires,
  formatearBuenosAires,
} from "@/lib/inventario/presentacion";
import { cn } from "@/lib/utils";

// Las piezas de las fichas del inventario (equipos y cilindros): tarjetas con
// título e ícono, y pares término/valor.

/** Un link dentro de una ficha: a otra ficha. */
export const LINK_FICHA = "text-accion underline-offset-4 hover:underline";

/**
 * Una tarjeta de la ficha: título con su ícono sobre una línea suave, y el
 * contenido debajo. Los bordes llevan `border-border`: sin color explícito,
 * Tailwind v4 los pinta del color del texto.
 */
export function Tarjeta({
  titulo,
  nota,
  icono: Icono,
  className,
  children,
}: {
  titulo: string;
  /** Al lado del título, más chica: «Horas de Buenos Aires». */
  nota?: string;
  icono: LucideIcon;
  /** Su lugar en la grilla de la ficha. */
  className?: string;
  children: ReactNode;
}) {
  return (
    <section
      className={cn(
        "rounded-lg border border-border bg-white shadow-sm",
        className,
      )}
    >
      <h2 className="flex items-center gap-2 border-b border-border px-4 py-2.5 text-sm font-semibold text-primary">
        <Icono className="h-4 w-4 text-primary/60" aria-hidden />
        {titulo}
        {nota && (
          <span className="text-xs font-normal text-muted-foreground">
            {nota}
          </span>
        )}
      </h2>
      <div className="px-4 py-2">{children}</div>
    </section>
  );
}

export function Dato({
  termino,
  children,
}: {
  termino: string;
  children: ReactNode;
}) {
  return (
    <div className="grid grid-cols-[9rem_1fr] items-baseline gap-3 py-2 text-sm">
      <dt className="text-muted-foreground">{termino}</dt>
      <dd className="font-medium text-primary">{children}</dd>
    </div>
  );
}

/** Un valor con su fecha de inicio debajo, más chica: «CIFA · O3 / desde …». */
export function ConDesde({
  children,
  desde,
  soloDia = false,
}: {
  children: ReactNode;
  desde: string | null;
  /** Sin la hora: en una tabla, donde dos fechas por fila la ensanchan. */
  soloDia?: boolean;
}) {
  return (
    <div className="space-y-0.5">
      <div>{children}</div>
      {desde && (
        <div className="text-xs font-normal text-muted-foreground">
          desde{" "}
          {soloDia ? fechaBuenosAires(desde) : formatearBuenosAires(desde)}
        </div>
      )}
    </div>
  );
}
