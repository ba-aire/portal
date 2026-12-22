/**
 * La escala de la página de una estación: TODOS los tamaños que cambian con
 * la pantalla están acá, en tres franjas. Para corregir un tamaño se cambia
 * este archivo, no los componentes.
 *
 *   Franja     Pantalla (CSS px)   Pensada para                     Variante
 *   móvil      < 1024              teléfonos y tablets              (ninguna)
 *   notebook   1024 a 1919         notebooks y monitores comunes    lg:
 *   grande     ≥ 1920              monitores grandes y teles        tv:
 *
 * (`tv` es un breakpoint de `@theme` en `app/globals.css`: 120rem.)
 *
 * Dentro de una franja la letra es FIJA: no crece con la tarjeta ni con la
 * ventana (una letra fluida, en `cqi` o con `vw`, dio valores enormes en una
 * notebook). La disposición, en cambio, sigue el ancho del marco: las variantes
 * `mediana:` y `ancha:` de `app/globals.css`.
 *
 * `FRANJAS` es la tabla, en px, [móvil, notebook, grande]. Las clases de abajo
 * la repiten escritas enteras, porque Tailwind solo genera las clases que ve
 * completas en el código; `tests/app/estaciones/escala.test.ts` controla que
 * cada clase diga lo mismo que la tabla.
 */
export const FRANJAS = {
  /** Variables CSS: las usan los cálculos de ancho y las grillas. */
  variables: {
    /** Ancho de la columna de la meteorológica y la cabina. */
    riel: [272, 272, 380],
    /** Separación entre los frentes. */
    "frentes-gap": [14, 14, 18],
    /** Frentes: piso de los textos chicos de las pantallas (frentes.css). */
    "fs-lcd-min": [11, 11, 12],
  },
  /** Tamaños de letra. */
  texto: {
    /** Los títulos de sección, el del gráfico y el de cada equipo. */
    seccion: [15, 15, 18],
    equipo: [15, 15, 19],
    /** Una lectura: nombre con su código, valor, unidad y estado. */
    nombre: [14, 14, 17],
    valor: [28, 28, 38],
    unidad: [13, 13, 15],
    estado: [12, 12, 14],
    /** Los números y las horas de los ejes. */
    eje: [11, 11, 13],
    /** Los paneles: rótulo, dato, dato principal y sus aclaraciones. */
    rotulo: [13, 13, 15],
    dato: [14, 14, 17],
    destacado: [20, 20, 26],
    chico: [12, 12, 14],
    /** Las listas de la cabina y los datos de un equipo. */
    lista: [13, 13, 16],
  },
} as const;

/** Las variables de `FRANJAS.variables`, en la raíz de la página. */
export const VARIABLES: Record<keyof typeof FRANJAS.variables, string> = {
  riel: "[--riel:272px] tv:[--riel:380px]",
  "frentes-gap": "[--frentes-gap:14px] tv:[--frentes-gap:18px]",
  "fs-lcd-min": "[--fs-lcd-min:11px] tv:[--fs-lcd-min:12px]",
};

/** La clase de la raíz de la página: todas las variables. */
export const ESCALA_ESTACION = Object.values(VARIABLES).join(" ");

/** Los tamaños de letra de `FRANJAS.texto`. */
export const TEXTO: Record<keyof typeof FRANJAS.texto, string> = {
  seccion: "text-[15px] tv:text-[18px]",
  equipo: "text-[15px] tv:text-[19px]",
  nombre: "text-[14px] tv:text-[17px]",
  valor: "text-[28px] tv:text-[38px]",
  unidad: "text-[13px] tv:text-[15px]",
  estado: "text-[12px] tv:text-[14px]",
  eje: "text-[11px] tv:text-[13px]",
  rotulo: "text-[13px] tv:text-[15px]",
  dato: "text-[14px] tv:text-[17px]",
  destacado: "text-[20px] tv:text-[26px]",
  chico: "text-[12px] tv:text-[14px]",
  lista: "text-[13px] tv:text-[16px]",
};

/**
 * La excepción a la letra fija: una tarjeta de lectura angosta. Se mide la
 * tarjeta (`@container/tarjeta`), no la ventana. Hasta 210 px el nombre baja a
 * 12 («Monóxido de nitrógeno (NO)» no entraba); hasta 180 no entra ni así:
 * queda solo el código y el estado sube a su línea. Hasta 240 el estado va
 * abreviado.
 */
export const TARJETA_ANGOSTA = {
  nombre: "@max-[210px]/tarjeta:text-[12px]",
  sinNombre: "@max-[180px]/tarjeta:hidden",
  soloCodigo: "hidden @max-[180px]/tarjeta:inline",
  estadoAlLado: "@max-[180px]/tarjeta:hidden",
  estadoArriba: "hidden @max-[180px]/tarjeta:inline-block",
  estadoEntero: "@max-[240px]/tarjeta:hidden",
  estadoCorto: "hidden @max-[240px]/tarjeta:inline",
} as const;
