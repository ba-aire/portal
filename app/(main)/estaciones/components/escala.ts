/**
 * La escala de la página de una estación: TODOS los tamaños que cambian con
 * la pantalla están acá, en tres franjas. Para corregir un tamaño se cambia
 * este archivo, no los componentes.
 *
 *   Franja     Pantalla (CSS px)   Pensada para                     Variante
 *   móvil      < 1024              teléfonos y tablets              (ninguna)
 *   notebook   1024 a 1799         notebooks y monitores comunes    lg:
 *   grande     ≥ 1800              monitores grandes y teles        tv:
 *
 * (`tv` es un breakpoint de `@theme` en `app/globals.css`: 112.5rem; un monitor de 1920 da
 * menos de 1920 cuando la ventana no está maximizada.)
 *
 * Dentro de una franja la letra es FIJA: no crece con la ventana (con `vw` dio
 * valores enormes en una notebook). La excepción son las tarjetas de lectura
 * (`LECTURA`, abajo): su letra es proporcional a la tarjeta, con piso y techo.
 * La disposición sigue el ancho del marco: las variantes `mediana:` y `ancha:`
 * de `app/globals.css`.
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
    riel: [272, 272, 340],
    /** Separación entre los frentes. */
    "frentes-gap": [14, 14, 18],
    /** Frentes: piso de los textos chicos de las pantallas (frentes.css). */
    "fs-lcd-min": [11, 11, 12],
  },
  /** Tamaños de letra. */
  texto: {
    /** Los títulos: sueltos (Frentes), los de las tarjetas y el de cada equipo. */
    suelto: [16, 16, 20],
    seccion: [14, 14, 17],
    equipo: [15, 15, 19],
    /** Los números y las horas de los ejes, y la fecha. */
    eje: [12, 12, 14],
    /** Los paneles: rótulo, dato, valor medido y sus aclaraciones. */
    rotulo: [13, 13, 15],
    dato: [14, 14, 17],
    meteo: [18, 18, 23],
    chico: [12, 12, 14],
    /** Las listas de la cabina y los datos de un equipo. */
    lista: [13, 13, 16],
  },
} as const;

/** Las variables de `FRANJAS.variables`, en la raíz de la página. */
export const VARIABLES: Record<keyof typeof FRANJAS.variables, string> = {
  riel: "[--riel:272px] tv:[--riel:340px]",
  "frentes-gap": "[--frentes-gap:14px] tv:[--frentes-gap:18px]",
  "fs-lcd-min": "[--fs-lcd-min:11px] tv:[--fs-lcd-min:12px]",
};

/** La clase de la raíz de la página: todas las variables. */
export const ESCALA_ESTACION = Object.values(VARIABLES).join(" ");

/** Los tamaños de letra de `FRANJAS.texto`. */
export const TEXTO: Record<keyof typeof FRANJAS.texto, string> = {
  suelto: "text-[16px] tv:text-[20px]",
  seccion: "text-[14px] tv:text-[17px]",
  equipo: "text-[15px] tv:text-[19px]",
  eje: "text-[12px] tv:text-[14px]",
  rotulo: "text-[13px] tv:text-[15px]",
  dato: "text-[14px] tv:text-[17px]",
  meteo: "text-[18px] tv:text-[23px]",
  chico: "text-[12px] tv:text-[14px]",
  lista: "text-[13px] tv:text-[16px]",
};

/**
 * La letra de una tarjeta de lectura, proporcional a la tarjeta (2026-12-23): en
 * la misma pantalla las tarjetas de La Boca miden 188 px y la de Córdoba, 255, y
 * con una letra igual el valor se comía la tarjeta chica. La relación es la de
 * la de Córdoba (34 px en una de 255).
 *
 * `cqi` es el % del ancho de la tarjeta sin su padding (`container: tarjeta`), y
 * `piso` y `techo`, los px entre los que se mueve. En un teléfono la tarjeta no
 * tiene proporción fija y la letra es la de `movil`.
 */
export const LECTURA = {
  codigo: { movil: 16, piso: 14, cqi: 7.1, techo: 20 },
  unidad: { movil: 14, piso: 12, cqi: 6.2, techo: 17 },
  valor: { movil: 34, piso: 24, cqi: 15.2, techo: 54 },
  estado: { movil: 13, piso: 12, cqi: 5.8, techo: 15 },
} as const;

/** Las clases de `LECTURA`. */
export const TEXTO_LECTURA: Record<keyof typeof LECTURA, string> = {
  codigo: "text-[16px] mediana:text-[clamp(14px,7.1cqi,20px)]",
  unidad: "text-[14px] mediana:text-[clamp(12px,6.2cqi,17px)]",
  valor: "text-[34px] mediana:text-[clamp(24px,15.2cqi,54px)]",
  estado: "text-[13px] mediana:text-[clamp(12px,5.8cqi,15px)]",
};

/**
 * En una tarjeta de lectura angosta (se mide la tarjeta, `@container/tarjeta`, no
 * la ventana) el estado va abreviado: «Error de conexión» no entra al lado de la hora.
 */
export const TARJETA_ANGOSTA = {
  estadoEntero: "@max-[190px]/tarjeta:sr-only",
  estadoCorto: "hidden @max-[190px]/tarjeta:inline",
} as const;
