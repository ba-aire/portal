"use client";

import * as React from "react";
import { toast } from "sonner";
import { Button, type ButtonProps } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/**
 * Un botón que puede quedar INACTIVO en vez de deshabilitado (el «inactive
 * button» de Primer; NN/g, estados de botón). Deshabilitado, el botón no se
 * puede enfocar ni tocar y no dice por qué: el usuario no sabe qué le falta.
 * Inactivo se ve apagado (el estilo deshabilitado de Carbon: opacidad y cursor
 * `not-allowed`), pero sigue en el orden del teclado con `aria-disabled`, y al
 * tocarlo avisa el motivo en un toast, que el lector de pantalla anuncia. El
 * motivo también va en `title`, para verlo al pasar el mouse.
 *
 * Con `motivoInactivo` vacío es un `Button` común. Sirve dentro de un
 * `DialogTrigger asChild`: inactivo, el clic hace `preventDefault` y el
 * diálogo no se abre.
 */
export const BotonInactivo = React.forwardRef<
  HTMLButtonElement,
  ButtonProps & { motivoInactivo?: string | null }
>(({ motivoInactivo, onClick, className, title, ...props }, ref) => {
  if (!motivoInactivo) {
    return (
      <Button
        ref={ref}
        onClick={onClick}
        className={className}
        title={title}
        {...props}
      />
    );
  }
  return (
    <Button
      ref={ref}
      aria-disabled="true"
      title={motivoInactivo}
      className={cn(className, "cursor-not-allowed opacity-50")}
      onClick={(e) => {
        e.preventDefault();
        toast.info(motivoInactivo);
      }}
      {...props}
    />
  );
});
BotonInactivo.displayName = "BotonInactivo";
