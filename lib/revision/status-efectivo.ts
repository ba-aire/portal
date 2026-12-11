// El status EFECTIVO de un minuto de silver, despues de las revisiones manuales
// vigentes: lo que va a hacer con el la horaria de data
// (silver.refresh_hourly_reading, V18 y V24 en ba-aire/data). Lo usan /datos
// (lib/datos/repository) y la vista previa de /validacion
// (lib/revision/repository), para que las dos pantallas digan lo mismo.
//
//   invalidado    un minuto ok o con alarma que una `invalidar` vigente saca
//   reincorporado una alarma que una `reincorporar` vigente devuelve, o un
//                 minuto de mantenimiento que una `reincorporar_mantenimiento`
//                 vigente devuelve; con una invalidacion vigente, no (gana la
//                 invalidacion, y el minuto queda con su status)
//
// La calibracion (zero, span) no cambia con ninguna revision. Es una copia de
// la regla de data: si data la cambia, se cambia aca y en STATUS_QUE_CAMBIA
// (lib/revision/presentacion.ts).

/** Las columnas del minuto, como las nombra la consulta que lo usa. */
type Columnas = {
  status: string;
  station_id: string;
  parameter_code: string;
  /** El measurement (equipo) del parametro. */
  measurement: string;
  /** El instante PUBLICADO del minuto: una hora antes para el BAM. */
  publicado: string;
};

/**
 * Un CASE de SQL que da el status efectivo. Recibe nombres de columna fijos
 * del código, nunca valores del request.
 */
export function statusEfectivoSql(c: Columnas): string {
  const vigente = (acciones: string) => `EXISTS (
      SELECT 1 FROM revision.v_vigente v
      WHERE v.accion IN (${acciones})
        AND v.station_id = ${c.station_id}
        AND (v.parameter_code = ${c.parameter_code} OR v.measurement = ${c.measurement})
        AND v.periodo @> ${c.publicado})`;
  const invalida = vigente("'invalidar'");
  return `CASE
    WHEN ${c.status} IN ('ok', 'alarm') AND ${invalida} THEN 'invalidado'
    WHEN ${c.status} = 'alarm' AND ${vigente("'reincorporar'")} THEN 'reincorporado'
    WHEN ${c.status} = 'service' AND ${vigente("'reincorporar_mantenimiento'")}
         AND NOT ${invalida} THEN 'reincorporado'
    ELSE ${c.status} END`;
}
