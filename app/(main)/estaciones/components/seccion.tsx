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
  "rounded-lg border border-border border-t-transparent bg-white bg-[linear-gradient(var(--linea),var(--linea))] bg-[length:100%_3px] bg-origin-border bg-no-repeat shadow-tarjeta";

export const LINEA_NEUTRA = "[--linea:var(--color-primary)]";

/**
 * El título de una sección, como en el resto del portal: en minúsculas y seminegrita,
 * 16 px si va suelto (Frentes) y 14 px dentro de una tarjeta, como los de las fichas
 * del inventario.
 */
export function TituloSeccion({
  id,
  children,
  suelto = false,
  className,
}: {
  id: string;
  children: ReactNode;
  suelto?: boolean;
  className?: string;
}) {
  return (
    <h2
      id={id}
      className={cn(
        "shrink-0 font-semibold leading-tight text-primary",
        suelto ? TEXTO.suelto : TEXTO.seccion,
        className,
      )}
    >
      {children}
    </h2>
  );
}

/**
 * Dos o tres botones de los que uno está elegido: la vista, el período. Como el
 * selector de índice del ICA (el elegido, navy), en los 32 px de los demás controles.
 */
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
      className="inline-flex h-8 shrink-0 items-stretch gap-0.5 rounded-lg border border-primary/30 bg-white p-0.5 shadow-sm tv:h-9"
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
            "rounded-md px-3 font-medium text-primary outline-hidden transition-colors focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1",
            TEXTO.rotulo,
            o.valor === valor
              ? "bg-primary text-primary-foreground"
              : !o.falta && "hover:bg-primary/10",
            o.falta && "cursor-not-allowed opacity-50",
          )}
        >
          {o.nombre}
        </button>
      ))}
    </div>
  );
}
