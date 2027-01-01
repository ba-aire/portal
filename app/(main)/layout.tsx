import { cookies } from "next/headers";
import Image from "next/image";
import { Suspense } from "react";
import { AppSidebar } from "@/components/sidebar/app-sidebar";
import { SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import balogo from "../../public/BA-primary.png";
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
          la barra del teléfono (WCAG 2.4.1). Invisible hasta que recibe el foco. */}
      <a
        href="#contenido"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-white focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-primary focus:shadow-md focus:outline-hidden focus:ring-2 focus:ring-primary"
      >
        Saltar al contenido
      </a>
      <AppSidebar />
      {/* min-w-0: sin esto, una tabla ancha (Descargas, Explorar Datos) estira
          el main más allá de la pantalla en vez de scrollear dentro de su caja. */}
      <main className="w-full min-w-0 h-dvh p-3">
        <div className="flex flex-col h-full rounded bg-gray-50 shadow-md shadow-black/25 overflow-auto">
          {/* Sin migas: el menú marca dónde se está y el título de cada
              página lo dice; las fichas llevan un link a su lista. En
              escritorio el menú se contrae desde el propio menú; en el
              teléfono, donde es un panel escondido, esta barra lo abre. */}
          <div className="flex items-center gap-2 bg-sidebar p-1.5 md:hidden">
            {/* El foco, turquesa: el de siempre es navy y acá no se vería. */}
            <SidebarTrigger className="h-10 w-10 text-secondary hover:bg-sidebar-accent focus-visible:ring-secondary focus-visible:ring-offset-0 [&_svg]:size-5" />
            <Image
              src={balogo}
              alt="Buenos Aires Ciudad"
              className="size-[30px] rounded-sm bg-accent object-contain"
            />
            <span className="text-sm font-semibold text-white">
              Red de Calidad del Aire
            </span>
          </div>
          {/* Crece con su contenido, salvo en las listas que scrollean dentro de
              su caja (`llenarAlto` del marco del inventario): ahí mide lo que
              queda de pantalla. En una ventana muy baja no baja de 30 rem, para
              que la tabla no desaparezca, y scrollea la página. */}
          <div
            id="contenido"
            tabIndex={-1}
            className="flex flex-1 flex-col focus:outline-hidden md:has-[[data-llenar-alto]]:min-h-[30rem]"
          >
            <Suspense fallback={<Loading />}>{children}</Suspense>
          </div>
        </div>
      </main>
    </SidebarProvider>
  );
}
