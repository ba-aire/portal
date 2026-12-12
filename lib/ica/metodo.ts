import type { Indice } from "./models";

// Los textos del modal "Cómo se calcula". Son un resumen, para leer en un
// minuto: el detalle (y cada decisión que no está en los documentos) vive en
// data/docs/indice-calidad-aire.md. Los NÚMEROS no están acá: la tabla de
// cortes y los factores de conversión se leen de airedb (schema `indice`), que
// es lo que data aplica.
//
// Las fuentes son las que cita ese documento, en su sitio oficial (el portal
// corre en la VPN, pero sus usuarios navegan: el mapa ya pide las teselas de
// OpenStreetMap). Las copias en PDF de data/docs/normas/ no se sirven desde acá.

export type Fuente = {
  titulo: string;
  /** Qué mirar en el documento. */
  detalle: string;
  url: string;
  tipo: "pdf" | "web";
};

/**
 * Una fórmula en LaTeX, que el modal dibuja con KaTeX, y qué es cada símbolo.
 * `tex` son sus partes: van lado a lado si entran y una debajo de la otra si no
 * (en un teléfono, "NowCast = …" y "w = …" no entran en una línea). En
 * `donde`, cada entrada es [símbolo en LaTeX, qué es].
 */
export type Formula = {
  tex: string[];
  donde: Array<[string, string]>;
};

/** Un párrafo del resumen, seguido de su fórmula si la presenta. */
export type Parrafo = { texto: string; formula?: Formula };

export type TextoMetodo = {
  titulo: string;
  resumen: Parrafo[];
  /** Debajo de la tabla de cortes: cómo leerla. */
  notasTabla: string[];
  fuentes: Fuente[];
};

/**
 * Qué contaminantes entran en cada índice y cuáles necesita cada tipo de
 * estación para que el índice esté completo. La regla de mínimos es la de la
 * EEA (informe ETC HE 2024/17, cap. 2), y data la aplica a los dos índices. Los
 * tipos de las estaciones salen de dim.stations.
 */
export const CONTAMINANTES: {
  titulo: string;
  incluye: Record<Indice, string>;
  regla: string;
  tipos: Array<{ tipos: string[]; nombre: string; minimo: string }>;
  notas: string[];
} = {
  titulo: "Qué contaminantes entran",
  incluye: {
    EPA: "El AQI usa PM₂.₅, PM₁₀, O₃, CO, SO₂ y NO₂: los que mida cada estación.",
    EEA: "El índice europeo usa PM₂.₅, PM₁₀, O₃, NO₂ y SO₂: los que mida cada estación. No incluye CO.",
  },
  regla:
    "Una estación que mide menos contaminantes da un índice mejor solo por eso. Por eso cada tipo de estación tiene un mínimo: si le falta alguno, el índice se calcula igual con lo que hay, pero se marca como incompleto (borde punteado en el mapa y en el calendario).",
  tipos: [
    {
      tipos: ["transito"],
      nombre: "Tránsito",
      minimo: "NO₂ y PM (PM₂.₅ o PM₁₀)",
    },
    // Una fila por tipo, aunque fondo e industrial pidan lo mismo: agrupados
    // en "Fondo e industrial", con "CIFA, La Boca" al lado, se leía como si
    // las dos estaciones fueran de los dos tipos (BAIRE-144).
    {
      tipos: ["industrial"],
      nombre: "Industrial",
      minimo: "NO₂, O₃ y PM (PM₂.₅ o PM₁₀)",
    },
    {
      tipos: ["fondo"],
      nombre: "Fondo",
      minimo: "NO₂, O₃ y PM (PM₂.₅ o PM₁₀)",
    },
  ],
  notas: [
    "El mínimo es la regla del índice europeo (informe ETC HE 2024/17, cap. 2). La EPA no define ninguno para el AQI: aplicarle el mismo es una decisión nuestra, para que los dos índices se puedan comparar.",
    "El tipo de cada estación es una clasificación nuestra, con la taxonomía europea, a partir de lo que publica el GCBA de cada sitio: no es un dato oficial.",
  ],
};

export const METODO: Record<Indice, TextoMetodo> = {
  EPA: {
    titulo: "Cómo se calcula el AQI (EPA)",
    resumen: [
      {
        texto:
          "El AQI (Air Quality Index) de la Agencia de Protección Ambiental de Estados Unidos (EPA) es un número de 0 a 500, dividido en seis categorías. Por encima de 500 la escala sigue: no se corta.",
      },
      {
        texto:
          "Para cada contaminante se toma su concentración en la ventana que fija la EPA: la media móvil de 8 horas para O₃ y CO, el promedio horario para NO₂ y SO₂, y el NowCast para PM₂.₅ y PM₁₀. El NowCast es una media ponderada de las últimas 12 horas que pesa más las recientes, y se compara contra los cortes de 24 horas:",
        formula: {
          tex: [
            String.raw`\mathrm{NowCast} = \dfrac{\sum_{i=0}^{11} w^{i}\, c_i}{\sum_{i=0}^{11} w^{i}}`,
            String.raw`w = \max\!\left(\dfrac{c_{\min}}{c_{\max}},\ 0{,}5\right)`,
          ],
          donde: [
            [
              "c_i",
              "el promedio de la hora i, con i = 0 la más reciente. Una hora sin dato válido no entra, y hacen falta al menos 2 de las 3 más recientes.",
            ],
            [
              String.raw`c_{\min},\ c_{\max}`,
              "el menor y el mayor de esos promedios.",
            ],
            [
              "w",
              "el peso. Con el aire estable vale casi 1 y el NowCast es un promedio de 12 horas; con un cambio brusco baja hasta 0,5 y mandan las últimas horas.",
            ],
          ],
        },
      },
      {
        texto:
          "Esa concentración se trunca a los decimales de la tabla, se ubica en su tramo y se interpola entre los extremos del tramo. El resultado se redondea al entero:",
        formula: {
          tex: [
            String.raw`I_p = \dfrac{I_{\text{alto}} - I_{\text{bajo}}}{C_{\text{alto}} - C_{\text{bajo}}}\,\bigl(C_p - C_{\text{bajo}}\bigr) + I_{\text{bajo}}`,
          ],
          donde: [
            ["C_p", "la concentración del contaminante, truncada."],
            [
              String.raw`C_{\text{bajo}},\ C_{\text{alto}}`,
              "los cortes del tramo en el que cae.",
            ],
            [
              String.raw`I_{\text{bajo}},\ I_{\text{alto}}`,
              "los valores del AQI en esos cortes.",
            ],
          ],
        },
      },
      {
        texto:
          "El AQI de la estación es el mayor de esos subíndices, y ese es el contaminante principal. El de la Ciudad es el de la peor estación, no un promedio: así lo hace la EPA con un área de varios monitores.",
      },
      {
        texto:
          "Hay dos AQI. El del mapa es el de cada hora, el que se describe arriba, para seguir el día. El calendario de cada estación usa el AQI diario oficial de la EPA, que se calcula con el día entero: PM₂.₅ y PM₁₀ con su promedio del día, O₃ y CO con la peor media móvil de 8 horas, y NO₂ y SO₂ con su peor hora. Ese cierra a las 08:00 del día siguiente, cuando terminan las ventanas de 8 horas del ozono.",
      },
    ],
    notasTabla: [
      "Los cortes son los de la Tabla 6 del documento técnico de la EPA, como los imprime: O₃ y CO en ppm, SO₂ y NO₂ en ppb, material particulado en µg/m³. 1 ppm son 1000 ppb: 0,070 ppm de O₃ son los 70 ppb que se ven en el mapa.",
      "Los tramos de PM₂.₅ y PM₁₀ son de 24 horas, y el NowCast se compara contra ellos.",
      "El O₃ de 1 hora solo cuenta cuando el de 8 horas pasa de 0,200 ppm, y el SO₂ de 24 horas, desde 305 ppb.",
    ],
    fuentes: [
      {
        titulo:
          "Technical Assistance Document for the Reporting of Daily Air Quality – the Air Quality Index (AQI)",
        detalle:
          "EPA-403/B-26-003, mayo de 2026. Tabla 6 (pág. 14): los cortes. Sección IV (págs. 13 a 17): el cálculo y el NowCast.",
        url: "https://document.airnow.gov/technical-assistance-document-for-the-reporting-of-daily-air-quailty.pdf",
        tipo: "pdf",
      },
      {
        titulo:
          "40 CFR Part 58, Appendix G: Uniform Air Quality Index (AQI) and Daily Reporting",
        detalle: "El reglamento federal que define el AQI.",
        url: "https://www.ecfr.gov/current/title-40/chapter-I/subchapter-C/part-58/appendix-Appendix%20G%20to%20Part%2058",
        tipo: "web",
      },
      {
        titulo: "Final Updates to the Air Quality Index for Particulate Matter",
        detalle:
          "Hoja informativa de la EPA (febrero de 2024): los cortes de PM₂.₅ vigentes desde el 6 de mayo de 2024.",
        url: "https://www.epa.gov/system/files/documents/2024-02/pm-naaqs-air-quality-index-fact-sheet.pdf",
        tipo: "pdf",
      },
      {
        titulo: "The NowCast for PM2.5 and PM10",
        detalle:
          "AirNow-Tech: cómo se calcula el NowCast del material particulado.",
        url: "https://forum.airnowtech.org/t/the-nowcast-for-pm2-5-and-pm10/172",
        tipo: "web",
      },
    ],
  },
  EEA: {
    titulo: "Cómo se calcula el índice europeo (EEA)",
    resumen: [
      {
        texto:
          "El índice europeo de calidad del aire de la Agencia Europea de Medio Ambiente (EEA) no tiene número: clasifica el aire en seis categorías, de Buena a Extremadamente mala.",
      },
      {
        texto:
          "Cada contaminante cae en una banda según su concentración media de la última hora, en µg/m³, y la estación toma la peor. Usa PM₂.₅, PM₁₀, O₃, NO₂ y SO₂; no incluye CO.",
      },
      {
        texto:
          "Las bandas son las de la revisión de 2024 y siguen las guías de la OMS de 2021: Buena y Aceptable son sus niveles guía de largo y de corto plazo, y las siguientes se fijaron con el mismo aumento de riesgo para la salud que las metas intermedias de PM₂.₅. Sus cortes son más bajos que los del AQI de la EPA en los cinco contaminantes, pero no se comparan uno a uno: el europeo mira la media de la última hora y el AQI ventanas más largas (NowCast de 12 h para PM, 8 h para O₃ y CO).",
      },
      {
        texto:
          "Hay dos índices. El del mapa es el de la hora. El calendario de cada estación pinta cada día con su peor hora, que es como la EEA clasifica los días en su historial. El día cierra a la 01:00 del siguiente.",
      },
      {
        texto:
          "No sirve para verificar el cumplimiento de normas: la propia EEA lo aclara.",
      },
    ],
    notasTabla: [
      "Concentración media de una hora, en µg/m³ (Tabla 5.2 del informe de la EEA). Los topes son inclusivos y no se redondea: hasta 5 µg/m³ de PM₂.₅ es Buena, y 5,4 ya es Aceptable.",
    ],
    fuentes: [
      {
        titulo: "European Air Quality Index: About the index",
        detalle:
          "EEA. El método: concentraciones horarias, el peor contaminante y los mínimos por tipo de estación.",
        url: "https://airindex.eea.europa.eu/AQI/index.html",
        tipo: "web",
      },
      {
        titulo:
          "ETC HE Report 2024/17: EEA's revision of the European air quality index bands",
        detalle:
          "Julio de 2025. Tabla 5.2 (pág. 35): las bandas. Capítulo 3: de dónde salen.",
        url: "https://doi.org/10.5281/zenodo.15781195",
        tipo: "pdf",
      },
      {
        titulo:
          "Directiva (UE) 2024/2881 relativa a la calidad del aire ambiente y a una atmósfera más limpia en Europa",
        detalle:
          "Artículo 22.2: el índice horario. Anexo VI, sección C: la condición de referencia de los gases, 293 K y 101,3 kPa.",
        url: "https://eur-lex.europa.eu/legal-content/ES/TXT/?uri=CELEX:32024L2881",
        tipo: "web",
      },
    ],
  },
};

/** La conversión de ppb a µg/m³ del índice europeo. */
export const CONVERSION: {
  titulo: string;
  texto: string[];
  formula: Formula;
  notas: string[];
} = {
  titulo: "De ppb a µg/m³",
  texto: [
    "Los analizadores miden los gases en ppb (partes por mil millones en volumen), y las bandas europeas están en µg/m³. El NO₂, el O₃ y el SO₂ se convierten con la condición de referencia que fija la Directiva (UE) 2024/2881, Anexo VI, sección C: 293 K (20 °C) y 101,3 kPa.",
  ],
  formula: {
    tex: [
      String.raw`C_{\mu\text{g/m}^3} = C_{\text{ppb}} \cdot \dfrac{M}{V_m}`,
      String.raw`V_m = \dfrac{R\,T}{P}`,
    ],
    donde: [
      ["M", "la masa molar del gas, en g/mol."],
      ["V_m", "el volumen molar en la condición de referencia, en L/mol."],
      ["R", "la constante de los gases, 8,314 J/(mol·K)."],
      [String.raw`T,\ P`, "293 K y 101,3 kPa."],
    ],
  },
  notas: [
    "El material particulado ya se mide en µg/m³ y no se convierte.",
    "No es la condición del Decreto 198/GCBA/06 (25 °C y 1 atm), que es la de las normas de la Ciudad: el índice europeo usa la de su directiva.",
  ],
};
