"use client";

import {
  AlertCircle,
  Cylinder,
  HardDrive,
  Loader2,
  Package,
  Plus,
  RefreshCw,
} from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import type { ReactNode } from "react";
import { PageHeader } from "@/components/page-header";
import SonnerToaster from "@/components/sonner-toaster";
import { Button } from "@/components/ui/button";
import type { CatalogoInventario } from "@/lib/inventario/models";
import { cn } from "@/lib/utils";
import NuevoInstrumento from "./nuevo-instrumento";

// Las vistas del inventario. El menú lateral tiene un solo ítem, Inventario:
// se pasa de una vista a otra con estas pestañas (se muestran cuando hay más
// de una). Los cilindros y los repuestos no son equipos (ADR 0019): tienen su
// vista. No hay vista del log completo: cada ficha muestra el de su equipo.
const VISTAS = [
  {
    title: "Equipos",
    url: "/inventario/equipos",
    icon: HardDrive,
    // La ficha de cada equipo (/inventario/equipos/12) marca esta pestaña.
    subrutas: true,
  },
  { title: "Cilindros", url: "/inventario/cilindros", icon: Cylinder },
  { title: "Repuestos", url: "/inventario/repuestos", icon: Package },
];

/**
 * Lo común a todas las pantallas del inventario: el título, las pestañas de
 * las vistas y el error. Las pantallas de equipos pasan además el catálogo
 * (el alta de un equipo es su acción secundaria) y `onRecargar` (Actualizar).
 * Las vistas que todavía no tienen registros (Cilindros, Repuestos) pasan
 * `pendiente`: muestran los mismos botones, deshabilitados, con ese motivo.
 */
export default function MarcoInventario({
  titulo,
  descripcion,
  catalogo,
  puedeEditar,
  cargando,
  error,
  onRecargar,
  llenarAlto = false,
  pendiente,
  children,
}: {
  titulo: string;
  descripcion: ReactNode;
  /** Solo en las pantallas de equipos. `null`: no se pudo leer. */
  catalogo?: CatalogoInventario | null;
  puedeEditar?: boolean;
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
  /**
   * La vista todavía no tiene registros en la base: Actualizar y Dar de alta
   * se muestran deshabilitados, con este texto al pasar el mouse.
   */
  pendiente?: string;
  children: ReactNode;
}) {
  const ruta = usePathname();
  const router = useRouter();
  const activa = (url: string, subrutas?: boolean) =>
    ruta === url || (subrutas === true && ruta.startsWith(`${url}/`));

  return (
    <div
      className={cn(
        "flex flex-col gap-5 p-4 md:p-6",
        llenarAlto && "md:min-h-0 md:flex-1",
      )}
    >
      <SonnerToaster />
      <PageHeader
        title={titulo}
        description={descripcion}
        acciones={
          <div className="flex items-center gap-2">
            {onRecargar && (
              <Button
                variant="ghost"
                size="sm"
                onClick={onRecargar}
                disabled={cargando}
                title="Volver a leer el inventario"
              >
                {cargando ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <RefreshCw className="h-4 w-4" />
                )}
                <span className="sr-only sm:not-sr-only">Actualizar</span>
              </Button>
            )}
            {pendiente && (
              // Un botón deshabilitado no recibe el mouse: el title va en el span.
              <span title={pendiente} className="flex items-center gap-2">
                <Button variant="ghost" size="sm" disabled>
                  <RefreshCw className="h-4 w-4" />
                  <span className="sr-only sm:not-sr-only">Actualizar</span>
                </Button>
                {puedeEditar && (
                  <Button variant="outline" disabled>
                    <Plus className="h-4 w-4" />
                    Dar de alta
                  </Button>
                )}
              </span>
            )}
            {puedeEditar && catalogo && (
              <NuevoInstrumento
                catalogo={catalogo}
                onRegistrado={(id) => router.push(`/inventario/equipos/${id}`)}
              />
            )}
          </div>
        }
      />

      {VISTAS.length > 1 && (
        <nav
          aria-label="Vistas del inventario"
          className="border-b border-border"
        >
          <ul className="-mb-px flex flex-wrap gap-1">
            {VISTAS.map((v) => (
              <li key={v.url}>
                <Link
                  href={v.url}
                  aria-current={activa(v.url, v.subrutas) ? "page" : undefined}
                  className={cn(
                    "inline-flex items-center gap-2 border-b-2 px-3 py-2 text-sm font-medium transition-colors",
                    activa(v.url, v.subrutas)
                      ? "border-secondary text-primary"
                      : "border-transparent text-muted-foreground hover:text-primary",
                  )}
                >
                  <v.icon className="h-4 w-4" />
                  {v.title}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      )}

      {catalogo === null && (
        <p className="flex items-center gap-2 text-sm text-red-600">
          <AlertCircle className="h-4 w-4" />
          No se pudo leer el catálogo de estaciones y modelos.
        </p>
      )}
      {error && (
        <p className="flex items-center gap-2 text-sm text-red-600">
          <AlertCircle className="h-4 w-4" />
          {error}
        </p>
      )}

      {children}
    </div>
  );
}
