"use client";

import {
  datos,
  estaciones,
  ica,
  inventario,
  mantenimiento,
  reportes,
} from "@/components/sidebar/items";
import { SidebarContent, SidebarGroup } from "@/components/ui/sidebar";
import useAvisos from "@/hooks/useAvisos";
import { CODIGOS_ESTACION, urlEstacion } from "@/lib/estaciones";
import { Menu } from "./sidebar-menu";
import { MenuSub } from "./sidebar-menu-sub";

// Un ítem por módulo, sin títulos de grupo ni separadores entre ellos
// (BAIRE-118): las únicas líneas del menú son las que lo separan del encabezado
// y del usuario (app-sidebar.tsx). Mantenimiento es otro ítem, debajo de
// Inventario.
export function Content() {
  const avisos = useAvisos();
  const porUrl = Object.fromEntries(
    CODIGOS_ESTACION.map((c) => [urlEstacion(c), avisos[c]]),
  );
  return (
    <SidebarContent className="scroll-menu">
      <SidebarGroup>
        <Menu items={ica} />
        <MenuSub
          title={estaciones.title}
          items={estaciones.items}
          icon={estaciones.icon}
          avisos={porUrl}
        />
        <MenuSub title={datos.title} items={datos.items} icon={datos.icon} />
        <Menu items={reportes} />
        <Menu items={inventario} />
        <Menu items={mantenimiento} />
      </SidebarGroup>
    </SidebarContent>
  );
}
