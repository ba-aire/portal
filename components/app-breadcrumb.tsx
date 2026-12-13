"use client";

import { usePathname } from "next/navigation";
import React from "react";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { esEstacion, nombreEstacion } from "@/lib/estaciones";
import { cn, splitPathName } from "@/lib/utils";

// Segmentos de la URL que no se muestran con la mayúscula inicial de siempre:
// "ica" es una sigla, y las pantallas de Datos se llaman como en el menú.
const ETIQUETAS: Record<string, string> = {
  cargas: "Carga manual",
  contaminante: "Explorador",
  descargas: "Descargas",
  ica: "ICA",
  validacion: "Validación",
};

/**
 * Rótulo de un segmento de la URL: el nombre de la estación si es un código
 * ("catalinas" → "La Boca"), una etiqueta fija si la tiene, y si no el
 * segmento con mayúscula inicial ("reporte-mensual" → "Reporte Mensual").
 */
export function etiquetaSegmento(parte: string, anterior?: string): string {
  // La ficha de un equipo, un cilindro o un repuesto: /inventario/equipos/12.
  // El id no se muestra: no es el número de serie, ni el del cilindro, ni el de
  // parte, que es como se conoce a cada uno (y la URL no tiene ninguno).
  if (
    (anterior === "equipos" ||
      anterior === "cilindros" ||
      anterior === "repuestos") &&
    /^\d+$/.test(parte)
  ) {
    return "Ficha";
  }
  if (esEstacion(parte)) return nombreEstacion(parte);
  if (ETIQUETAS[parte]) return ETIQUETAS[parte];
  return parte
    .split("-")
    .map((palabra) => palabra.charAt(0).toUpperCase() + palabra.slice(1))
    .join(" ");
}

// Pantallas de Datos que cuelgan de la raíz de la URL (las urls conservan su
// nombre viejo) pero que en el menú están bajo «Datos»: las migas lo dicen igual
// que el Explorador, que sí vive en /datos/contaminante.
const BAJO_DATOS = new Set(["cargas", "validacion", "descargas"]);

/** Las partes de la ruta que se muestran, con «datos» delante si corresponde. */
export function partesDeMigas(partes: string[]): string[] {
  return BAJO_DATOS.has(partes[0] ?? "") ? ["datos", ...partes] : partes;
}

// Las migas son solo texto: varias rutas intermedias ("/datos") no tienen
// página, así que no se muestran como links. La última es la página actual.
export function AppBreadCrumb() {
  const pathName = usePathname();
  const partesRuta = partesDeMigas(splitPathName(pathName));

  return (
    <Breadcrumb className={cn("flex items-center ml-5")}>
      <BreadcrumbList>
        {partesRuta.map((parte, index) => (
          <React.Fragment key={partesRuta.slice(0, index + 1).join("/")}>
            <BreadcrumbItem>
              {index === partesRuta.length - 1 ? (
                <BreadcrumbPage className="font-medium text-primary">
                  {etiquetaSegmento(parte, partesRuta[index - 1])}
                </BreadcrumbPage>
              ) : (
                <span className="font-medium text-primary/70">
                  {etiquetaSegmento(parte, partesRuta[index - 1])}
                </span>
              )}
            </BreadcrumbItem>
            {partesRuta.length > index + 1 && <BreadcrumbSeparator />}
          </React.Fragment>
        ))}
      </BreadcrumbList>
    </Breadcrumb>
  );
}
