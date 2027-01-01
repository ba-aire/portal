"use client";

import type { LucideIcon } from "lucide-react";
import {
  AlertCircle,
  ArrowLeft,
  Cylinder,
  HardDrive,
  Package,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { Cargando, ErrorLectura } from "@/components/lectura";
import { PageHeader } from "@/components/page-header";
import { HOJA, MARGEN_ENCABEZADO } from "@/components/pagina";
import { Button } from "@/components/ui/button";
import type { CatalogoInventario } from "@/lib/inventario/models";
import { cn } from "@/lib/utils";

// Las vistas del inventario. El menú lateral tiene un solo ítem, Inventario:
// se pasa de una vista a otra con estas pestañas (se muestran cuando hay más
// de una). Los cilindros y los repuestos no son equipos (ADR 0019): tienen su
// vista. No hay vista del log completo: cada ficha muestra el de su equipo.
export type Vista = {
  title: string;
  url: string;
  icon: LucideIcon;
};

const VISTAS: Vista[] = [
  {
    title: "Equipos",
    url: "/inventario/equipos",
    icon: HardDrive,
  },
  {
    title: "Cilindros",
    url: "/inventario/cilindros",
    icon: Cylinder,
  },
  {
    title: "Repuestos",
    url: "/inventario/repuestos",
    icon: Package,
  },
];

/**
 * Lo común a todas las pantallas del inventario: el título, las pestañas de
 * las vistas y el error. Cada pantalla pasa lo de su lectura y sus
 * `acciones` (el alta de lo que lista), a la derecha del título.
 */
export default function MarcoInventario({
  titulo,
  descripcion,
  catalogo,
  cargando,
  error,
  onReintentar,
  llenarAlto = false,
  acciones,
  volver,
  insignia,
  nombrePropio = false,
  vistas = VISTAS,
  etiquetaVistas = "Vistas del inventario",
  children,
}: {
  /** Las pestañas: las del inventario, o las de otro módulo (Mantenimiento). */
  vistas?: Vista[];
  etiquetaVistas?: string;
  titulo: string;
  descripcion: ReactNode;
  /**
   * Solo en una ficha: la lista de la que cuelga, como botón arriba del título
   * («← Volver a equipos»). Con esto no se muestran las pestañas.
   */
  volver?: { href: string; texto: string };
  /** El estado, junto al título (ver PageHeader). */
  insignia?: ReactNode;
  /** El título es un nombre propio: va como se escribe, no en mayúsculas. */
  nombrePropio?: boolean;
  /** `null`: no se pudo leer, y se avisa. */
  catalogo?: CatalogoInventario | null;
  /** El usuario espera la lista: al entrar y al reintentar. */
  cargando?: boolean;
  error?: string | null;
  /** Va con el error. No hay «Actualizar»: la lista se recarga sola (useLectura). */
  onReintentar?: () => void;
  /**
   * Ocupa el alto que queda en la pantalla, para que scrollee solo el hijo que
   * lleve `min-h-0 overflow-auto` (la tabla de Equipos) y no toda la página.
   * Desde `md`: en un teléfono, con los filtros apilados, a la tabla le
   * quedaría muy poco alto.
   */
  llenarAlto?: boolean;
  /** Los botones de la página: el alta de una lista, o los de una ficha. */
  acciones?: ReactNode;
  children: ReactNode;
}) {
  const ruta = usePathname();
  // Las pestañas son las listas del módulo: adentro de una ficha no van.
  const conPestanas = !volver && vistas.length > 1;
  // En un marco angosto, solo el ícono; el texto queda para el lector de
  // pantalla. Va en la fila del título para no correr la lista.
  const leyendo = cargando && !error && (
    <Cargando textoClassName="sr-only @min-[640px]/marco:not-sr-only" />
  );

  return (
    <div
      // El layout lo busca para no dejar crecer a #contenido con la tabla.
      data-llenar-alto={llenarAlto || undefined}
      className={cn("flex flex-1 flex-col", llenarAlto && "md:min-h-0")}
    >
      {/* Dos contenedores `marco` del mismo ancho, el encabezado y la hoja: las
          pantallas se acomodan a él, no al de la ventana (con la barra lateral
          abierta o cerrada). `z-1`: la pestaña marcada tapa el borde de la hoja. */}
      <div
        className={cn(
          "@container/marco relative z-1 flex flex-col gap-5",
          MARGEN_ENCABEZADO,
          conPestanas ? "-mb-px" : "pb-4",
        )}
      >
        <div className="space-y-3">
          {volver && (
            <Button asChild variant="outline" size="xs">
              <Link href={volver.href}>
                <ArrowLeft aria-hidden />
                {volver.texto}
              </Link>
            </Button>
          )}
          <PageHeader
            title={titulo}
            description={descripcion}
            insignia={
              <>
                {insignia}
                {volver && leyendo}
              </>
            }
            mayusculas={!nombrePropio}
            variasAcciones={volver !== undefined}
            acciones={
              volver ? (
                acciones
              ) : (
                <>
                  {leyendo}
                  {acciones}
                </>
              )
            }
          />
        </div>

        {conPestanas && (
          <nav aria-label={etiquetaVistas}>
            {/* En una fila siempre: partidas en dos, en un teléfono, la pestaña de
              abajo parecía de otro nivel. Si un día no entran, se desplazan. */}
            <ul className="flex gap-1 overflow-x-auto">
              {vistas.map((v) => (
                <li key={v.url}>
                  <Link
                    href={v.url}
                    aria-current={ruta === v.url ? "page" : undefined}
                    className={cn(
                      "inline-flex items-center gap-2 whitespace-nowrap border-b-2 px-2.5 py-2 text-sm font-medium transition-colors @min-[640px]/marco:px-3",
                      ruta === v.url
                        ? "border-primary text-primary"
                        : "border-transparent text-muted-foreground hover:text-primary",
                    )}
                  >
                    <v.icon className="h-4 w-4" aria-hidden />
                    {v.title}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        )}
      </div>

      <div
        className={cn(
          "@container/marco flex flex-1 flex-col gap-5",
          HOJA,
          llenarAlto && "md:min-h-0",
        )}
      >
        {catalogo === null && (
          <p
            role="alert"
            className="flex items-center gap-2 text-sm text-red-700"
          >
            <AlertCircle className="h-4 w-4" aria-hidden />
            No se pudo leer el catálogo de estaciones y modelos.
          </p>
        )}
        {error && (
          <ErrorLectura
            error={error}
            cargando={cargando}
            onReintentar={onReintentar}
          />
        )}

        {children}
      </div>
    </div>
  );
}
