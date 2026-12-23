/**
 * La escala de la página de una estación: TODOS los tamaños de letra están acá.
 * Para corregir uno se cambia este archivo, no los componentes.
 *
 * La letra es FIJA: la misma en una notebook y en un monitor de 27 pulgadas, como en
 * el resto del portal y en Grafana. La página se mira sentado frente a la pantalla,
 * a la misma distancia en las dos: con más lugar entra más contenido, no letra más
 * grande. Hasta el 2026-12-23 crecía en pantallas grandes y con el tamaño de la
 * tarjeta, y para ver la página entera había que alejarse del monitor (un valor
 * medía 54 px; en Grafana, unos 22). `tests/app/estaciones/escala.test.ts` controla
 * que ningún tamaño dependa de la pantalla.
 *
 * La disposición sí sigue el ancho del marco: las variantes `mediana:` y `ancha:`
 * de `app/globals.css`.
 */

/** Las variables CSS de la raíz de la página. */
export const ESCALA_ESTACION = [
  // Ancho de la columna de la meteorológica y la cabina.
  "[--riel:272px]",
  // Frentes: la separación, y el piso de los textos chicos de las pantallas.
  "[--frentes-gap:14px]",
  "[--fs-lcd-min:11px]",
].join(" ");

export const TEXTO = {
  /** Los títulos: sueltos (Frentes), los de las tarjetas y el de cada equipo. */
  suelto: "text-[16px]",
  seccion: "text-[14px]",
  equipo: "text-[15px]",
  /** Los números y las horas de los ejes, y la fecha. */
  eje: "text-[12px]",
  /** Los paneles: rótulo, dato, valor medido y sus aclaraciones. */
  rotulo: "text-[13px]",
  dato: "text-[14px]",
  meteo: "text-[16px]",
  chico: "text-[12px]",
  /** Las listas de la cabina y los datos de un equipo. */
  lista: "text-[13px]",
} as const;

/**
 * La letra de una tarjeta de lectura. En un teléfono, donde van de a dos, es algo
 * más grande.
 */
export const TEXTO_LECTURA = {
  codigo: "text-[16px] mediana:text-[14px]",
  unidad: "text-[14px] mediana:text-[12px]",
  valor: "text-[34px] mediana:text-[28px]",
  estado: "text-[13px] mediana:text-[12px]",
} as const;

/**
 * En una tarjeta de lectura angosta (se mide la tarjeta, `@container/tarjeta`, no
 * la ventana) el estado va abreviado: «Error de conexión» no entra al lado de la hora.
 */
export const TARJETA_ANGOSTA = {
  estadoEntero: "@max-[190px]/tarjeta:sr-only",
  estadoCorto: "hidden @max-[190px]/tarjeta:inline",
} as const;
