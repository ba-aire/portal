"use client";

import { PanelLeftClose, PanelLeftOpen } from "lucide-react";
import {
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@/components/ui/sidebar";

/**
 * Contrae el menú a sus íconos, o lo vuelve a abrir, desde el propio menú: en
 * escritorio no hay barra arriba del contenido (no hay migas), así que el botón
 * vive donde está lo que mueve. También lo hacen Ctrl+B (⌘B) y un clic en el
 * borde del menú. En el teléfono el menú es un panel que se cierra solo: no va.
 */
export function ContraerMenu() {
  const { open, isMobile, toggleSidebar } = useSidebar();
  if (isMobile) return null;
  const texto = open ? "Contraer el menú" : "Expandir el menú";
  const Icono = open ? PanelLeftClose : PanelLeftOpen;
  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <SidebarMenuButton
          onClick={toggleSidebar}
          tooltip={texto}
          aria-keyshortcuts="Control+B"
          className="text-sidebar-foreground/80"
        >
          <Icono aria-hidden />
          <span>{texto}</span>
          <kbd
            aria-hidden
            className="ml-auto font-sans text-xs text-sidebar-foreground/60"
          >
            Ctrl B
          </kbd>
        </SidebarMenuButton>
      </SidebarMenuItem>
    </SidebarMenu>
  );
}
