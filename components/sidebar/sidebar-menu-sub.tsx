"use client";

import { ChevronRight, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";

import {
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSub,
  SidebarMenuSubButton,
  SidebarMenuSubItem,
  useSidebar,
} from "@/components/ui/sidebar";

import { type AvisosEstacion, textoAvisos } from "@/lib/location/avisos";

interface Item {
  title: string;
  url: string;
}
interface ModuleMenuProps {
  title: string;
  icon: LucideIcon;
  items: Array<Item>;
  /** url de un subítem → sus equipos en alarma o sin lectura (Estaciones). */
  avisos?: Record<string, AvisosEstacion | undefined>;
}

const NUMERO =
  "grid h-[18px] min-w-[18px] place-items-center rounded-full px-1 text-[11px] font-bold leading-none tabular-nums";

/** Cuántos equipos piden atención, al final del renglón; con texto, no solo
 * color: el número en alarma va lleno y el de sin lectura, con borde. En el ítem
 * elegido el de alarma va en rojo: el rosa se pierde sobre el turquesa (1,1:1). */
function Avisos({
  a,
  elegido,
}: {
  a: AvisosEstacion | undefined;
  elegido: boolean;
}) {
  const texto = textoAvisos(a);
  if (!a || !texto) return null;
  return (
    <span className="ml-auto flex gap-1" title={texto}>
      <span className="sr-only">: {texto}</span>
      {a.alarma > 0 && (
        <span
          aria-hidden
          className={`${NUMERO} ${elegido ? "bg-[#b83646] text-white" : "bg-[#ffced1] text-[#972334]"}`}
        >
          {a.alarma}
        </span>
      )}
      {a.sinLectura > 0 && (
        <span
          aria-hidden
          className={`${NUMERO} border border-dashed border-current`}
        >
          {a.sinLectura}
        </span>
      )}
    </span>
  );
}

// El título abre y cierra el grupo; cada subítem es un link de verdad (se llega
// con Tab y se abre en otra pestaña).
export function MenuSub({
  title,
  items,
  icon: Icon,
  avisos = {},
}: ModuleMenuProps) {
  const [isOpen, setIsOpen] = useState(true);
  const pathName = usePathname();
  const { setOpenMobile } = useSidebar();
  // Con el menú contraído no se ven los subítems: el ícono lleva un punto y su
  // tooltip dice qué estación y qué le pasa.
  const conAviso = items.filter((i) => textoAvisos(avisos[i.url]));
  const enAlarma = items.some((i) => avisos[i.url]?.alarma);
  const tooltip = conAviso.length
    ? `${title} · ${conAviso.map((i) => `${i.title}: ${textoAvisos(avisos[i.url])}`).join(" · ")}`
    : title;

  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <Collapsible
          defaultOpen
          onOpenChange={(open) => setIsOpen(open)}
          className="group/collapsible"
        >
          <CollapsibleTrigger asChild>
            <SidebarMenuButton tooltip={tooltip} className="relative">
              <Icon />
              {conAviso.length > 0 && (
                <span
                  aria-hidden
                  className={`absolute top-1 right-1 hidden size-2 rounded-full ring-2 ring-sidebar group-data-[collapsible=icon]:block ${
                    enAlarma ? "bg-[#ffa9ae]" : "bg-sidebar-foreground/70"
                  }`}
                />
              )}
              <span>{title}</span>
              <ChevronRight
                className={`ml-auto transition-transform ${
                  isOpen ? "rotate-90" : "rotate-0"
                }`}
              />
            </SidebarMenuButton>
          </CollapsibleTrigger>
          <SidebarMenuSub>
            {items.map((item) => (
              <CollapsibleContent
                key={item.title}
                className={`transition-[max-height] ease-in-out duration-300 ${
                  isOpen ? "max-h-[200px] opacity-100" : "max-h-0 opacity-0"
                }`}
              >
                <SidebarMenuSubItem>
                  <SidebarMenuSubButton
                    asChild
                    isActive={pathName === item.url}
                  >
                    <Link
                      href={item.url}
                      aria-current={pathName === item.url ? "page" : undefined}
                      onClick={() => setOpenMobile(false)}
                    >
                      <span>{item.title}</span>
                      <Avisos
                        a={avisos[item.url]}
                        elegido={pathName === item.url}
                      />
                    </Link>
                  </SidebarMenuSubButton>
                </SidebarMenuSubItem>
              </CollapsibleContent>
            ))}
          </SidebarMenuSub>
        </Collapsible>
      </SidebarMenuItem>
    </SidebarMenu>
  );
}
