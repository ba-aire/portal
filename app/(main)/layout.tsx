import { cookies } from "next/headers";
import { Suspense } from "react";
import { AppBreadCrumb } from "@/components/app-breadcrumb";
import { AppSidebar } from "@/components/sidebar/app-sidebar";
import { SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import Loading from "../loading";

export const metadata = {
  title: "BA Aire - Inicio",
  description: "Sistema de Gestión de la Red de Calidad del Aire.",
};

export default async function InicioLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // sidebar state
  const cookieStore = await cookies();
  const defaultOpen = cookieStore.get("sidebar:state")?.value === "true";

  return (
    <SidebarProvider defaultOpen={defaultOpen}>
      {/* Primer foco de cada página: con el teclado, saltea el menú lateral y
          las migas (WCAG 2.4.1). Invisible hasta que recibe el foco. */}
      <a
        href="#contenido"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-white focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-primary focus:shadow-md focus:outline-hidden focus:ring-2 focus:ring-primary"
      >
        Saltar al contenido
      </a>
      <AppSidebar />
      {/* min-w-0: sin esto, una tabla ancha (Descargas, Explorar Datos) estira
          el main más allá de la pantalla en vez de scrollear dentro de su caja. */}
      <main className="w-full min-w-0 h-screen p-3">
        <div className="flex flex-col h-full rounded bg-gray-50 shadow-md shadow-black/25 overflow-auto">
          <div className="flex">
            <SidebarTrigger />
            <AppBreadCrumb />
          </div>
          <div
            id="contenido"
            tabIndex={-1}
            className="flex flex-1 flex-col focus:outline-hidden"
          >
            <Suspense fallback={<Loading />}>{children}</Suspense>
          </div>
        </div>
      </main>
    </SidebarProvider>
  );
}
