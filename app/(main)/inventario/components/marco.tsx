"use client";

import type { LucideIcon } from "lucide-react";
import {
  AlertCircle,
  ArrowLeft,
  Cylinder,
  HardDrive,
  Loader2,
  Package,
  RefreshCw,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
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
  /** Si la pestaña queda marcada en las páginas que cuelgan de su url. */
  subrutas?: boolean;
};

const VISTAS: Vista[] = [
  {
    title: "Equipos",
    url: "/inventario/equipos",
    icon: HardDrive,
    // La ficha de cada equipo (/inventario/equipos/12) marca esta pestaña.
    subrutas: true,
  },
  {
    title: "Cilindros",
    url: "/inventario/cilindros",
    icon: Cylinder,
    subrutas: true,
  },
  {
    title: "Repuestos",
    url: "/inventario/repuestos",
    icon: Package,
    subrutas: true,
  },
];

/**
 * Lo común a todas las pantallas del inventario: el título, las pestañas de
 * las vistas y el error. Cada pantalla pasa `onRecargar` (Actualizar) y sus
 * `acciones` (el alta de lo que lista), a la derecha del título.
 */
export default function MarcoInventario({
  titulo,
  descripcion,
  catalogo,
  cargando,
  error,
  onRecargar,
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
   * La lista de la que cuelga una ficha: un link arriba del título («← Equipos»),
   * el lugar donde se lo busca para volver. Reemplaza a las migas.
   */
  volver?: { href: string; texto: string };
  /** El estado, junto al título (ver PageHeader). */
  insignia?: ReactNode;
  /** El título es un nombre propio: va como se escribe, no en mayúsculas. */
  nombrePropio?: boolean;
  /** `null`: no se pudo leer, y se avisa. */
  catalogo?: CatalogoInventario | null;
  cargando?: boolean;
  error?: string | null;
  onRecargar?: () => void;
  /**
   * Ocupa el alto que queda en la pantalla, para que scrollee solo el hijo que
   * lleve `min-h-0 overflow-auto` (la tabla de Equipos) y no toda la página.
   * Desde `md`: en un teléfono, con los filtros apilados, a la tabla le
   * quedaría muy poco alto.
   */
  llenarAlto?: boolean;
  /** Los botones de la vista (el alta), después de Actualizar. */
  acciones?: ReactNode;
  children: ReactNode;
}) {
  const ruta = usePathname();
  const activa = (url: string, subrutas?: boolean) =>
    ruta === url || (subrutas === true && ruta.startsWith(`${url}/`));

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
          vistas.length > 1 ? "-mb-px" : "pb-4",
        )}
      >
        <div className="space-y-1.5">
          {volver && (
            <Link
              href={volver.href}
              className="inline-flex items-center gap-1 rounded-sm text-sm font-medium text-accion hover:underline focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden />
              {volver.texto}
            </Link>
          )}
          <PageHeader
            title={titulo}
            description={descripcion}
            insignia={insignia}
            mayusculas={!nombrePropio}
            accionesAlLado
            acciones={
              <div className="flex items-center gap-2">
                {onRecargar && (
                  // En un marco angosto, solo el ícono (cuadrado, como los demás
                  // botones de 32 px); el texto queda para el lector de pantalla.
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={onRecargar}
                    disabled={cargando}
                    title="Volver a leer el inventario"
                    className="w-8 px-0 @min-[640px]/marco:w-auto @min-[640px]/marco:px-3"
                  >
                    {cargando ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <RefreshCw className="h-4 w-4" />
                    )}
                    <span className="sr-only @min-[640px]/marco:not-sr-only">
                      Actualizar
                    </span>
                  </Button>
                )}
                {acciones}
              </div>
            }
          />
        </div>

        {vistas.length > 1 && (
          <nav aria-label={etiquetaVistas}>
            {/* En una fila siempre: partidas en dos, en un teléfono, la pestaña de
              abajo parecía de otro nivel. Si un día no entran, se desplazan. */}
            <ul className="flex gap-1 overflow-x-auto">
              {vistas.map((v) => (
                <li key={v.url}>
                  <Link
                    href={v.url}
                    aria-current={
                      activa(v.url, v.subrutas) ? "page" : undefined
                    }
                    className={cn(
                      "inline-flex items-center gap-2 whitespace-nowrap border-b-2 px-2.5 py-2 text-sm font-medium transition-colors @min-[640px]/marco:px-3",
                      activa(v.url, v.subrutas)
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
          <p
            role="alert"
            className="flex items-center gap-2 text-sm text-red-700"
          >
            <AlertCircle className="h-4 w-4" aria-hidden />
            {error}
          </p>
        )}

        {children}
      </div>
    </div>
  );
}
