import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { TEXTO } from "./escala";

/**
 * Las tarjetas, el gráfico, Meteorológica y Cabina: blancas, con un borde gris muy
 * claro y una línea de 3 px arriba, del color de `--linea`: el del estado del
 * equipo (`TONO[…].borde`) o, donde no hay estado, navy (`LINEA_NEUTRA`). La línea
 * es un fondo que llega hasta el borde, y así sigue las esquinas redondeadas.
 */
export const SUPERFICIE =
  "rounded-[14px] border border-[#dbe4ea] border-t-transparent bg-white bg-[linear-gradient(var(--linea),var(--linea))] bg-[length:100%_3px] bg-origin-border bg-no-repeat shadow-superficie";

export const LINEA_NEUTRA = "[--linea:var(--color-primary)]";

/**
 * El título de una sección, en mayúsculas. Con una barra adelante si va suelto; sin
 * ella dentro de una tarjeta, que ya tiene su línea arriba.
 */
export function TituloSeccion({
  id,
  children,
  barra = true,
  className,
}: {
  id: string;
  children: ReactNode;
  barra?: boolean;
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
      {barra && (
        <span aria-hidden className="h-[17px] w-1 rounded-full bg-primary" />
      )}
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
