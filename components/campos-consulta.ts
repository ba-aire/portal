/**
 * Tamaño de los campos de las consultas de Datos (Explorador, Descargas,
 * Validación, Carga manual), el mismo que la barra de filtros del inventario
 * (BAIRE-155): controles de 32 px con texto de 13 px. A diferencia del
 * inventario, acá la etiqueta va ARRIBA del campo, en 12 px: son formularios
 * que se arman y se ejecutan con un botón, no un filtro en vivo sobre una lista
 * (el "small" de los formularios por defecto de Carbon: campo de 32 px,
 * etiqueta de 12 px encima).
 */

/** La fila de campos: baja entera cuando no entra. */
export const FILA_CAMPOS = "flex flex-wrap items-end gap-3";
/** Un campo: su etiqueta encima del control. */
export const CAMPO = "grid gap-1.5";
/** La etiqueta del campo, que sigue siendo su nombre accesible (`htmlFor`). */
export const ETIQUETA = "text-xs";
/** Select o botón que abre un popover (fechas, estaciones). */
export const CONTROL = "h-8 border-input bg-white px-2.5 text-[13px]";
/** El botón que ejecuta la consulta, a la altura de los campos. */
export const BOTON = "h-8 px-3 text-[13px]";
