"use client";

import { ClipboardList, Truck } from "lucide-react";
import type { ComponentProps } from "react";
import MarcoInventario, { type Vista } from "../../inventario/components/marco";

// Las vistas de Mantenimiento (BAIRE-117): lo que está afuera o abierto, y el
// registro de todo. Cada mantenimiento tiene su ficha, que marca «Registro».
const VISTAS: Vista[] = [
  { title: "En service", url: "/mantenimiento/en-service", icon: Truck },
  {
    title: "Registro",
    url: "/mantenimiento/registro",
    icon: ClipboardList,
    subrutas: true,
  },
];

/** El marco del inventario, con las pestañas de Mantenimiento. */
export default function MarcoMantenimiento(
  props: Omit<
    ComponentProps<typeof MarcoInventario>,
    "vistas" | "etiquetaVistas"
  >,
) {
  return (
    <MarcoInventario
      {...props}
      vistas={VISTAS}
      etiquetaVistas="Vistas de mantenimiento"
    />
  );
}
