"use client";

import {
  cargas,
  datos,
  descargas,
  estaciones,
  ica,
  inventario,
  reportes,
  validacion,
} from "@/components/sidebar/items";
import {
  SidebarContent,
  SidebarGroup,
  SidebarGroupLabel,
  SidebarSeparator,
} from "@/components/ui/sidebar";
import { Menu } from "./sidebar-menu";
import { MenuSub } from "./sidebar-menu-sub";

// El menú va por módulos, cada uno con su título y separados por una línea
// (BAIRE-118): lo que se mira en vivo, los datos medidos y el inventario de
// equipos. Mantenimiento entra como un módulo más, debajo de Inventario.
export function Content() {
  return (
    <SidebarContent className="gap-0">
      <SidebarGroup>
        <SidebarGroupLabel>Tiempo real</SidebarGroupLabel>
        <Menu items={ica} />
        <MenuSub
          title={estaciones.title}
          items={estaciones.items}
          icon={estaciones.icon}
        />
      </SidebarGroup>
      <SidebarSeparator />
      <SidebarGroup>
        <SidebarGroupLabel>Datos</SidebarGroupLabel>
        <Menu items={datos} />
        <Menu items={reportes} />
        <Menu items={descargas} />
        <Menu items={validacion} />
        <Menu items={cargas} />
      </SidebarGroup>
      <SidebarSeparator />
      <SidebarGroup>
        <SidebarGroupLabel>Inventario</SidebarGroupLabel>
        <Menu items={inventario} />
      </SidebarGroup>
    </SidebarContent>
  );
}
