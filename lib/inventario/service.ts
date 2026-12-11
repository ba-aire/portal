// Lo que la base rechaza por una razón que quien registra puede corregir: un
// 400 con un mensaje para mostrar. Cualquier otro error sigue siendo un 500.
export class InventarioRechazado extends Error {}

// Mensajes de las CHECK de inventario.movimiento (V22), por nombre de constraint.
const CHECKS: Record<string, string> = {
  movimiento_motivo_ck: "El motivo necesita al menos 10 caracteres",
  movimiento_registrado_por_ck: "Falta el usuario que registra",
};

// Las funciones de V22 y V23 sugieren a quien las llama desde psql la función que
// corresponde ("para cambiarlo de cabina, inventario.mudar"). En el portal es
// un botón.
const ACCIONES: Record<string, string> = {
  "inventario.mudar": "«Mudar»",
  "inventario.instalar": "«Instalar»",
  "inventario.retirar": "«Retirar»",
  "inventario.ubicar": "«Trasladar»",
  "inventario.baja": "«Dar de baja»",
  "inventario.anular": "«Anular»",
};

type ErrorDePg = Error & { code?: string; constraint?: string };

/**
 * Traduce un error de las funciones de `inventario` a algo para el usuario, o
 * lo devuelve tal cual si no es de los esperables. Igual que lib/revision y
 * lib/carga:
 *
 *   22023 invalid_parameter_value: el mensaje propio de la función, en
 *         castellano (instante futuro, movimientos fuera de orden, aparato sin
 *         cadencia, no es el último movimiento, modelo desconocido...).
 *   23P01 exclusion_violation: la cabina ya tiene un aparato en ese equipo; el
 *         mensaje nombra cuál.
 *   23505 unique_violation: ese modelo y serie ya están, o el movimiento ya
 *         estaba anulado. También con mensaje propio.
 *   23514 check_violation: una CHECK del log; se traduce por constraint.
 */
export function traducirError(error: unknown): unknown {
  const e = error as ErrorDePg;
  switch (e?.code) {
    case "22023":
    case "23P01":
    case "23505":
      return new InventarioRechazado(mensaje(e.message));
    case "23514":
      return new InventarioRechazado(
        CHECKS[e.constraint ?? ""] ??
          "El movimiento no cumple las reglas de la base",
      );
    default:
      return error;
  }
}

function mensaje(s: string) {
  let m = s;
  for (const [funcion, boton] of Object.entries(ACCIONES)) {
    m = m.replaceAll(funcion, boton);
  }
  return m.charAt(0).toUpperCase() + m.slice(1);
}
