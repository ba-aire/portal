import type { EstadoElegible, TipoMantenimiento } from "./models";

// Qué se registra con el formulario único de un equipo (BAIRE-190). Lo que le
// pasa a un equipo es un hecho con una nota: puede ser un mantenimiento, un
// cambio de ubicación o de estado, o los dos. De lo elegido sale qué se le pide
// a la base.

/** Lo elegido en «Mantenimiento»: un tipo, cerrar el abierto, o ninguno. */
export type Eleccion = TipoMantenimiento | "cierre" | "ninguno" | "";

/**
 * - `mantenimiento`: uno donde está, sin cambiarlo (un chequeo de span).
 * - `hecho`: uno donde está, que además le cambia el estado (una reparación).
 * - `salida`: pasa a mantenimiento y abre uno, hasta que vuelva.
 * - `cierre`: cierra el abierto sin moverlo.
 * - `vuelta`: lo cambia y cierra el abierto.
 * - `movimiento`: solo cambia de ubicación o de estado.
 */
export type Registro =
  | "mantenimiento"
  | "hecho"
  | "salida"
  | "cierre"
  | "vuelta"
  | "movimiento";

/** Qué se registra; null si todavía falta elegir. `estado` null: queda igual. */
export function queSeRegistra(
  eleccion: Eleccion,
  cambia: boolean,
  estado: EstadoElegible | "",
): Registro | null {
  if (eleccion === "") return null;
  if (!cambia) {
    if (eleccion === "ninguno") return null;
    return eleccion === "cierre" ? "cierre" : "mantenimiento";
  }
  if (eleccion === "ninguno") return "movimiento";
  if (eleccion === "cierre") return "vuelta";
  return estado === "en_mantenimiento" ? "salida" : "hecho";
}

/** Por qué lo elegido no va junto, dicho en una frase; null si va. */
export function noVaJunto({
  eleccion,
  cambia,
  estado,
  abiertoId,
  instantaneo,
}: {
  eleccion: Eleccion;
  cambia: boolean;
  estado: EstadoElegible | "";
  abiertoId: number | null;
  /** El tipo elegido es un instante (la configuración). */
  instantaneo: boolean;
}): string | null {
  if (!cambia || estado !== "en_mantenimiento") return null;
  if (abiertoId !== null && eleccion !== "ninguno" && eleccion !== "") {
    return `Sigue en mantenimiento, con el #${abiertoId} abierto: para cambiarlo de lugar o de proveedor, elegí «Ninguno».`;
  }
  if (instantaneo) {
    return "Una configuración es un instante: no abre una salida a mantenimiento. Elegí otro tipo.";
  }
  return null;
}

/** Lo que se va a registrar, en una frase corta, al lado del botón. */
export function textoRegistro({
  registro,
  tipo,
  terminado,
  abiertoId,
  estado,
  lugar,
}: {
  registro: Registro | null;
  /** El nombre del tipo de mantenimiento. */
  tipo: string;
  terminado: boolean;
  abiertoId: number | null;
  /** El nombre del estado al que pasa; vacío si no cambia o falta elegirlo. */
  estado: string;
  lugar: string;
}): string | null {
  if (registro === null) return null;
  const partes: string[] = [];
  const nombre = tipo.toLowerCase();
  if (registro === "salida") partes.push(`${nombre}, abierto hasta que vuelva`);
  if (registro === "mantenimiento" || registro === "hecho") {
    partes.push(terminado ? nombre : `${nombre}, que queda abierto`);
  }
  if (registro === "cierre" || registro === "vuelta") {
    partes.push(`cierre del mantenimiento #${abiertoId}`);
  }
  if (estado) partes.push(`pase a «${estado}»${lugar ? ` en ${lugar}` : ""}`);
  return partes.length > 0 ? `Se registra: ${partes.join("; ")}.` : null;
}
