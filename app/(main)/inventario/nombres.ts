import "server-only";
import { cache } from "react";
import { leerNombreCilindro } from "@/lib/inventario/cilindros/repository";
import { leerNombreEquipo } from "@/lib/inventario/repository";
import { leerNombreRepuesto } from "@/lib/inventario/repuestos/repository";

// El nombre de lo que muestra cada ficha, leído en el servidor: lo usan la
// pestaña (generateMetadata) y el primer render del título. `cache` hace una
// sola consulta por pedido para las dos. Si airedb no responde, la ficha se
// llama como antes («Ficha del equipo») y ella misma muestra el error.
function sinError<T>(leer: (id: number) => Promise<T | null>) {
  return cache(async (id: number): Promise<T | null> => {
    try {
      return await leer(id);
    } catch (error) {
      console.error("Error leyendo el nombre de una ficha en airedb:", error);
      return null;
    }
  });
}

export const nombreEquipo = sinError(leerNombreEquipo);
export const nombreCilindro = sinError(leerNombreCilindro);
export const nombreRepuesto = sinError(leerNombreRepuesto);
