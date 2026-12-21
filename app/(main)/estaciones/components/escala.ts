/**
 * La escala de la página de una estación: TODOS los tamaños que cambian con
 * la pantalla están acá, en tres franjas (2026-12-17). Para corregir un
 * tamaño se cambia este archivo, no los componentes.
 *
 *   Franja     Pantalla (CSS px)   Pensada para                     Variante
 *   móvil      < 1024              teléfonos y tablets; scrollea    (ninguna)
 *   notebook   1024 a 1919         notebooks y monitores comunes    lg:
 *   grande     ≥ 1920              monitores grandes y teles        tv:
 *
 * (`tv` es un breakpoint de `@theme` en `app/globals.css`: 120rem.)
 *
 * Dentro de una franja la letra es FIJA: no crece con la tarjeta ni con la
 * ventana (una letra fluida, en `cqi` o con `vw`, dio valores enormes en una
 * notebook). Lo único que se estira es el ancho de las tarjetas, entre su
 * mínimo y su máximo, y la letra de cada franja está elegida para entrar en
 * su tarjeta mínima. El mínimo de notebook sale de su pantalla más chica:
 * 1024 px con el menú abierto deja ~166 px a cada una de cuatro columnas.
 *
 * `FRANJAS` es la tabla, en px, [móvil, notebook, grande]. Las clases de
 * abajo la repiten escritas enteras, porque Tailwind solo genera las clases
 * que ve completas en el código; `tests/app/estaciones/escala.test.ts`
 * controla que cada clase diga lo mismo que la tabla.
 *
 * Los títulos de la página y de las secciones y las tarjetas de la cabina no
 * cambian por franja (son los originales; el título de la página sigue la
 * escala de `PageHeader`). Los frentes son dibujos y escalan con su lugar en
 * el rack.
 */
export const FRANJAS = {
  /** Variables CSS: las usan los cálculos de ancho y las grillas. */
  variables: {
    /** Ancho de la tarjeta de un contaminante (Compacta). */
    "tarjeta-min": [160, 160, 240],
    "tarjeta-max": [360, 280, 400],
    /** Ancho de una tarjeta meteorológica, y la separación entre ellas. */
    "meteo-min": [76, 76, 140],
    "meteo-max": [200, 168, 220],
    "meteo-gap": [12, 8, 12],
    /** Detallada: alto mínimo de cada fila (si no entran, scrollean). */
    "det-fila-min": [68, 68, 84],
    /** Detallada: ancho de la columna del código y el valor (y ver
        `DET_FILA_ALTA`). */
    "det-izquierda-min": [330, 330, 400],
    "det-izquierda-max": [420, 420, 520],
    /** Frentes: piso de los textos chicos de las pantallas (frentes.css). */
    "fs-lcd-min": [11, 11, 12],
  },
  /** Tamaños de letra. */
  texto: {
    /**
     * Compacta: nombre con su código, valor, unidad, estado y los números del
     * eje de la curva (2026-12-21). Valor, unidad y estado son los de la
     * página antes de BAIRE-93 (30, 14 y 12: text-3xl, text-sm y text-xs),
     * que se volvieron a poner el 2026-12-18; grande conserva los suyos. El
     * nombre, 14 como la unidad; el eje, 11 como el mínimo de las pantallas
     * de Frentes (`fs-lcd-min`).
     */
    nombre: [14, 14, 18],
    valor: [30, 30, 40],
    unidad: [14, 14, 15],
    estado: [12, 12, 15],
    eje: [11, 11, 12],
    /** Meteorológica: rótulo, valor y unidad; los originales (14, 20, 12). */
    meteoRotulo: [14, 14, 14],
    meteoValor: [20, 20, 22],
    meteoUnidad: [12, 12, 13],
    /** Detallada: valor, unidad/estado, y código/máx/mín/eje. */
    detValor: [22, 22, 28],
    detTexto: [13, 13, 15],
    detChico: [12, 12, 14],
  },
  /** Relleno de la tarjeta de un contaminante (Compacta). */
  relleno: {
    px: [16, 16, 20],
    py: [12, 12, 16],
  },
} as const;

/** Las variables de `FRANJAS.variables`, en la raíz de la página. */
export const VARIABLES: Record<keyof typeof FRANJAS.variables, string> = {
  "tarjeta-min": "[--tarjeta-min:160px] tv:[--tarjeta-min:240px]",
  "tarjeta-max":
    "[--tarjeta-max:360px] lg:[--tarjeta-max:280px] tv:[--tarjeta-max:400px]",
  "meteo-min": "[--meteo-min:76px] tv:[--meteo-min:140px]",
  "meteo-max":
    "[--meteo-max:200px] lg:[--meteo-max:168px] tv:[--meteo-max:220px]",
  "meteo-gap": "[--meteo-gap:12px] lg:[--meteo-gap:8px] tv:[--meteo-gap:12px]",
  "det-fila-min": "[--det-fila-min:68px] tv:[--det-fila-min:84px]",
  "det-izquierda-min":
    "[--det-izquierda-min:330px] tv:[--det-izquierda-min:400px]",
  "det-izquierda-max":
    "[--det-izquierda-max:420px] tv:[--det-izquierda-max:520px]",
  "fs-lcd-min": "[--fs-lcd-min:11px] tv:[--fs-lcd-min:12px]",
};

/** La clase de la raíz de la página: todas las variables. */
export const ESCALA_ESTACION = Object.values(VARIABLES).join(" ");

/** Los tamaños de letra de `FRANJAS.texto`. */
export const TEXTO: Record<keyof typeof FRANJAS.texto, string> = {
  nombre: "text-[14px] tv:text-[18px]",
  valor: "text-[30px] tv:text-[40px]",
  unidad: "text-[14px] tv:text-[15px]",
  estado: "text-[12px] tv:text-[15px]",
  eje: "text-[11px] tv:text-[12px]",
  meteoRotulo: "text-[14px]",
  meteoValor: "text-[20px] tv:text-[22px]",
  meteoUnidad: "text-[12px] tv:text-[13px]",
  detValor: "text-[22px] tv:text-[28px]",
  detTexto: "text-[13px] tv:text-[15px]",
  detChico: "text-[12px] tv:text-[14px]",
};

/**
 * La única excepción a la letra fija de la franja: una tarjeta meteorológica
 * de menos de 100 px de ancho (1024 px con el menú abierto deja 81 px a cada
 * una de las ocho) no tiene lugar para la letra original, 14 y 20: el rótulo
 * se cortaba («Humed…») y «1008 hPa» tocaba los bordes. Ahí van 12 y 18, lo
 * que entra. Se mide la tarjeta (`@container/meteo`), no la ventana: a 1024
 * con el menú cerrado las tarjetas miden 105 px y llevan la original.
 */
export const METEO_ANGOSTA = {
  rotulo: "@max-[100px]/meteo:text-[12px]",
  valor: "@max-[100px]/meteo:text-[18px]",
} as const;

/**
 * La otra: en una tarjeta de contaminante de menos de 200 px de ancho (167 a
 * 1024 con el menú abierto) el nombre no entra («Óxidos de nitrógeno (NOₓ)»
 * pide ~185 px a 14 px): queda solo el código. Y el estado (alarma,
 * calibración) no entra al lado del valor: sube a la línea del código, que
 * tiene lugar. Se mide la tarjeta (`@container/tarjeta`), como la
 * meteorológica.
 */
export const TARJETA_ANGOSTA = {
  nombre: "@max-[200px]/tarjeta:hidden",
  estadoAlLado: "@max-[200px]/tarjeta:hidden",
  estadoArriba: "hidden @max-[200px]/tarjeta:inline",
} as const;

/**
 * Detallada con filas altas: si cada fila mide 96 px o más (pantallas de
 * ~900 px de alto en adelante: 105 px en 1440×900, 133 en Centenario con
 * tres filas), el valor va a 28 px en lugar de 22, porque sobra alto y a 22
 * quedaba chico al lado de la Compacta (30). En las filas bajas (70 px en
 * 1536×730) no entra. Con 28, «NO 8,4 · NO₂ 17,9 · NOₓ 26,3 ppb» pide
 * ~375 px y en los 330 de la columna saltaba a dos líneas: la columna pasa a
 * 380 como mínimo, solo en las filas altas (siempre, a 1024 con el menú
 * abierto, dejaba la curva en ~140 px). Y solo si la lista mide 900 px de
 * ancho o más: en 1024 con el menú abierto (~700 px), aun con filas altas,
 * la columna de 380 dejaba la curva en ~140 px; ahí queda en 22. Lo decide
 * `ContaminantesDetallada`
 * midiendo la primera fila, y lo aplica también al eje de tiempo, que va
 * fuera de las filas y se alinea con ese ancho.
 */
export const DET_FILA_ALTA = {
  minimo: 96,
  anchoMinimo: 900,
  valor: "lg:text-[28px]",
  izquierda:
    "lg:w-[clamp(max(var(--det-izquierda-min),380px),29%,var(--det-izquierda-max))]",
} as const;

/** El relleno de `FRANJAS.relleno`. */
export const RELLENO: Record<keyof typeof FRANJAS.relleno, string> = {
  px: "px-[16px] tv:px-[20px]",
  py: "py-[12px] tv:py-[16px]",
};
