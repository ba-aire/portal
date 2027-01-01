import { ACCION_EQUIPO } from "./models";
// Lo que la base rechaza por una razón que quien registra puede corregir: un
// 400 con un mensaje para mostrar. Cualquier otro error sigue siendo un 500.
export class InventarioRechazado extends Error {}

// Mensajes de las CHECK de los logs del inventario (V22, V30, V31, V33) y de sus
// tablas, por nombre de constraint. Las funciones validan casi todo antes de
// insertar, con su propio mensaje: estas quedan para lo que se escape.
const MOTIVO_CORTO = "El motivo necesita al menos 10 caracteres";
const SIN_USUARIO = "Falta el usuario que registra";
const CHECKS: Record<string, string> = {
  movimiento_motivo_ck: MOTIVO_CORTO,
  movimiento_registrado_por_ck: SIN_USUARIO,
  cilindro_movimiento_motivo_ck: MOTIVO_CORTO,
  cilindro_movimiento_registrado_por_ck: SIN_USUARIO,
  certificado_cilindro_motivo_ck: MOTIVO_CORTO,
  stock_movimiento_motivo_ck: MOTIVO_CORTO,
  stock_movimiento_registrado_por_ck: SIN_USUARIO,
  cilindros_numero_ck: "Falta el número de cilindro",
  cilindros_certificado_ck: "Falta el número de certificado",
  cilindros_concentracion_ck: "La concentración tiene que ser positiva",
  cilindros_vencimiento_ck:
    "El vencimiento tiene que ser posterior a la certificación",
  cilindros_incertidumbre_ck:
    "La incertidumbre tiene que ser mayor que 0 y menor que 100 %",
  cilindros_nox_incertidumbre_ck:
    "La incertidumbre del NOx tiene que ser mayor que 0 y menor que 100 %",
  cilindros_nox_ck:
    "El NOx solo va en un cilindro de NO, y su incertidumbre con su concentración",
  cilindros_valvula_cga_ck: "La válvula es un número CGA de tres cifras",
  cilindros_presiones_ck:
    "La presión mínima de uso tiene que ser menor que la de llenado",
  documentos_es_pdf_ck: "El archivo no es un PDF",
  documentos_tamano_ck: "El PDF pesa más de 10 MB",
  documentos_nombre_ck: "Falta el nombre del archivo",
  proveedores_nombre_ck: "El nombre necesita al menos 2 caracteres",
  proveedores_provee_algo_ck:
    "Un proveedor provee cilindros, repuestos o los dos",
  repuestos_marca_ck: "Falta la marca",
  repuestos_numero_parte_ck: "Falta el número de parte",
  repuestos_descripcion_ck: "La descripción necesita al menos 3 caracteres",
  repuestos_unidad_ck: "Falta la unidad",
  stock_movimiento_proveedor_ck:
    "El proveedor va solo en un ingreso de repuestos",
  // data V34: el mantenimiento.
  mantenimiento_descripcion_ck:
    "La descripción necesita al menos 10 caracteres",
  mantenimiento_realizado_por_ck:
    "Quién lo hizo no puede pasar de 120 caracteres",
  mantenimiento_remito_ck: "El remito no puede pasar de 60 caracteres",
  mantenimiento_registrado_por_ck: SIN_USUARIO,
  mantenimiento_asiento_trabajo_ck: "El trabajo necesita al menos 3 caracteres",
  mantenimiento_asiento_realizado_por_ck:
    "Quién lo hizo no puede pasar de 120 caracteres",
  mantenimiento_asiento_motivo_ck: MOTIVO_CORTO,
  mantenimiento_asiento_registrado_por_ck: SIN_USUARIO,
};

// Las funciones sugieren a quien las llama desde psql la función que
// corresponde ("un equipo se da de baja con inventario.baja"). En el portal es
// un botón.
const ACCIONES: Record<string, string> = {
  // data V34: una bomba en uso se monta en un equipo, con el mismo botón.
  "se registra con inventario.montar_bomba": `se registra con «${ACCION_EQUIPO}», eligiendo «En uso» y el equipo`,
  "se mueve con cambiar_estado": `se mueve con «${ACCION_EQUIPO}»`,
  "inventario.cambiar_estado": `«${ACCION_EQUIPO}»`,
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
 *         cadencia, clase que no corresponde al estado, no es el último
 *         movimiento, modelo desconocido...).
 *   23P01 exclusion_violation: en ese puesto ya mide otro aparato y no se dijo
 *         a qué estado pasa; el mensaje nombra cuál.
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
