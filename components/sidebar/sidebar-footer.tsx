"use server";

import { ChevronUp, LogOutIcon, UserPlusIcon } from "lucide-react";
import Link from "next/link";
import { logout } from "@/app/actions/auth/";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  SidebarFooter,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/components/ui/sidebar";
import { verifySession } from "@/lib/auth-session";
import { Avatar, AvatarFallback } from "../ui/avatar";
import { ContraerMenu } from "./contraer-menu";

interface CookieResponse {
  isAuth: boolean;
  data: {
    userId: string;
    userName: string;
    email: string;
    role: string;
  };
}

// Iniciales del nombre ("Admin Dev" -> "AD"), armadas acá: el avatar no se
// pide a ningún servicio externo, que recibiría el correo de cada usuario.
function iniciales(nombre: string): string {
  const partes = nombre.trim().split(/\s+/).filter(Boolean);
  const letras = partes.slice(0, 2).map((p) => p.charAt(0).toUpperCase());
  return letras.join("") || "?";
}

// Cómo se llama cada rol en pantalla: el código (VIEWER, EDITOR, ADMIN) es el
// de la base, en inglés.
const NOMBRE_ROL: Record<string, string> = {
  VIEWER: "Lectura",
  EDITOR: "Edición",
  ADMIN: "Administración",
};

export async function Footer() {
  // user cookie sesion data
  const cookie: CookieResponse = await verifySession();
  const userName = cookie.data.userName;
  const userRole = cookie.data.role;

  return (
    <SidebarFooter>
      {/* Cerrar sesión es un formulario: funciona sin JavaScript y sin un
          diálogo de confirmación, que sólo agregaba un paso (se vuelve a
          entrar con el correo y la contraseña). */}
      <form id="cerrar-sesion" action={logout} hidden />
      <ContraerMenu />
      <SidebarMenu>
        <SidebarMenuItem>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <SidebarMenuButton size={"lg"}>
                <Avatar className="h-7 w-7 rounded-lg" aria-hidden>
                  <AvatarFallback className="rounded-lg bg-secondary text-primary text-xs font-bold">
                    {iniciales(userName)}
                  </AvatarFallback>
                </Avatar>
                <p className="font-bold text-base">{userName}</p>
                <ChevronUp className="ml-auto" aria-hidden />
              </SidebarMenuButton>
            </DropdownMenuTrigger>
            <DropdownMenuContent
              side="top"
              className="w-(--radix-popper-anchor-width) min-w-56"
            >
              <DropdownMenuLabel className="font-normal">
                <span className="block truncate font-medium">{userName}</span>
                <span className="block truncate text-xs text-neutral-600">
                  {NOMBRE_ROL[userRole] ?? userRole}
                </span>
              </DropdownMenuLabel>
              <DropdownMenuSeparator />
              {userRole === "ADMIN" && (
                <DropdownMenuItem asChild>
                  <Link href="/admin">
                    <UserPlusIcon aria-hidden />
                    <span>Registrar usuario</span>
                  </Link>
                </DropdownMenuItem>
              )}
              <DropdownMenuItem asChild>
                <button type="submit" form="cerrar-sesion" className="w-full">
                  <LogOutIcon aria-hidden />
                  <span>Cerrar sesión</span>
                </button>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </SidebarMenuItem>
      </SidebarMenu>
    </SidebarFooter>
  );
}
