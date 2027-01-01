"use client";

import { Plus } from "lucide-react";
import { forwardRef } from "react";
import { Button } from "@/components/ui/button";

/**
 * «Dar de alta» de cada lista del inventario, al lado del título: es la acción
 * principal de la lista, así que va en el primario, como «Nueva carga». De 32 px,
 * como los demás botones de las listas (no se mezclan de tamaño). En un
 * marco de menos de 300 px (un teléfono de 320) no entra junto al título:
 * queda el «+», con el nombre en `aria-label` y `title`. Va con forwardRef:
 * es el disparador (asChild) del diálogo del alta.
 */
export const BotonDarDeAlta = forwardRef<
  HTMLButtonElement,
  React.ComponentProps<typeof Button>
>((props, ref) => (
  <Button
    ref={ref}
    size="sm"
    aria-label="Dar de alta"
    title="Dar de alta"
    className="w-8 px-0 @min-[300px]/marco:w-auto @min-[300px]/marco:px-3"
    {...props}
  >
    <Plus className="h-4 w-4" aria-hidden />
    <span className="hidden @min-[300px]/marco:inline">Dar de alta</span>
  </Button>
));
BotonDarDeAlta.displayName = "BotonDarDeAlta";
