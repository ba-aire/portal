import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { TEXTO } from "./escala";

/**
 * Las tarjetas y el gráfico: de blanco a un gris que apenas se nota, en el mismo
 * ángulo que Meteorológica y Cabina, con un borde gris navy muy claro y sombra.
 */
export const SUPERFICIE =
  "border border-[#d3dce6] bg-gradient-to-br from-white to-[#f5f7f9] shadow-tarjeta";

/** El título de una sección: barra de color y mayúsculas. */
export function TituloSeccion({
  id,
  children,
  barra = "bg-primary",
  className,
}: {
  id: string;
  children: ReactNode;
  barra?: string;
  className?: string;
}) {
  return (
    <h2
      id={id}
      className={cn(
        "flex shrink-0 items-center gap-2 font-bold uppercase leading-tight tracking-[0.07em] text-primary",
        TEXTO.seccion,
        className,
      )}
    >
      <span aria-hidden className={cn("h-[17px] w-1 rounded-full", barra)} />
      {children}
    </h2>
  );
}

/** Dos o tres botones de los que uno está elegido: la vista, el período. */
export function Segmentos<V extends string>({
  rotulo,
  opciones,
  valor,
  onValor,
}: {
  rotulo: string;
  opciones: ReadonlyArray<{ valor: V; nombre: string; falta?: string }>;
  valor: V;
  onValor: (v: V) => void;
}) {
  return (
    // biome-ignore lint/a11y/useSemanticElements: un fieldset no suma nada a tres botones con aria-pressed.
    <div
      role="group"
      aria-label={rotulo}
      className="inline-flex shrink-0 rounded-lg bg-[#dbe2e9] p-0.5"
    >
      {opciones.map((o) => (
        <button
          key={o.valor}
          type="button"
          aria-pressed={o.valor === valor}
          // Inactivo y no disabled: se llega con Tab y dice por qué.
          aria-disabled={o.falta ? true : undefined}
          title={o.falta}
          onClick={() => !o.falta && onValor(o.valor)}
          className={cn(
            "h-7 rounded-md px-3 font-medium text-[#3f5866] outline-hidden transition-colors focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1 tv:h-8",
            TEXTO.rotulo,
            o.valor === valor &&
              "bg-white text-primary shadow-[0_1px_2px_rgb(20_49_67/0.18)] ring-1 ring-primary",
            o.falta && "cursor-not-allowed opacity-50",
          )}
        >
          {o.nombre}
        </button>
      ))}
    </div>
  );
}
