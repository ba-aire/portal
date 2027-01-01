"use client";

import { Plus } from "lucide-react";
import { forwardRef } from "react";
import { Button } from "@/components/ui/button";

/**
 * La acción principal de una página, arriba a la derecha, en la fila del título:
 * «Dar de alta», «Nueva carga», «Nueva revisión», «Registrar». En un marco de
 * menos de 300 px no entra junto al título y queda el «+», con el nombre en
 * `aria-label` y `title`. Con forwardRef: es el disparador (asChild) de su diálogo.
 */
export const BotonPrincipal = forwardRef<
  HTMLButtonElement,
  React.ComponentProps<typeof Button> & { texto: string; nombre?: string }
>(({ texto, nombre = texto, ...props }, ref) => (
  <Button
    ref={ref}
    size="sm"
    aria-label={nombre}
    title={nombre === texto ? undefined : nombre}
    className="w-8 px-0 @min-[300px]/marco:w-auto @min-[300px]/marco:px-3"
    {...props}
  >
    <Plus className="h-4 w-4" aria-hidden />
    <span className="hidden @min-[300px]/marco:inline">{texto}</span>
  </Button>
));
BotonPrincipal.displayName = "BotonPrincipal";
