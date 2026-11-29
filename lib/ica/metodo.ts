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

export type TextoMetodo = {
  titulo: string;
  /** Párrafos del resumen, en orden. */
  resumen: string[];
  /** La fórmula, si el índice tiene número. */
  formula: string | null;
  /** Debajo de la tabla de cortes: cómo leerla. */
  notasTabla: string[];
  fuentes: Fuente[];
};

// Lo mismo en los dos: data aplica a los dos índices la regla de mínimos de la
// EEA, y la leyenda del mapa la muestra como borde punteado.
const INCOMPLETO =
  "Un índice incompleto (borde punteado en el mapa) es el de una estación a la que le faltan contaminantes para su tipo: una de tránsito necesita NO₂ y PM; una de fondo o industrial, NO₂, O₃ y PM. Se calcula igual, pero puede salir mejor de lo que es solo porque mide menos.";

export const METODO: Record<Indice, TextoMetodo> = {
  EPA: {
    titulo: "Cómo se calcula el AQI (EPA)",
    resumen: [
      "El AQI (Air Quality Index) de la Agencia de Protección Ambiental de Estados Unidos (EPA) es un número de 0 a 500, dividido en seis categorías. Por encima de 500 la escala sigue: no se corta.",
      "Para cada contaminante se toma su concentración en la ventana que fija la EPA: el NowCast de las últimas 12 horas para PM₂.₅ y PM₁₀ (un promedio que pesa más las horas recientes), la media móvil de 8 horas para O₃ y CO, y el promedio horario para NO₂ y SO₂. Se trunca a los decimales de la tabla, se ubica en su tramo y se interpola entre los extremos del tramo, redondeando al entero:",
      "El AQI de la estación es el mayor de esos subíndices, y ese es el contaminante principal. El de la Ciudad es el de la peor estación, no un promedio: así lo hace la EPA con un área de varios monitores.",
      "Es el AQI de la hora, para seguir el día. El oficial de la EPA es diario y se publica con el día cerrado.",
      INCOMPLETO,
    ],
    formula:
      "AQI = (I_alto − I_bajo) / (C_alto − C_bajo) × (C − C_bajo) + I_bajo",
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
      "El índice europeo de calidad del aire de la Agencia Europea de Medio Ambiente (EEA) no tiene número: clasifica el aire en seis categorías, de Buena a Extremadamente mala.",
      "Cada contaminante cae en una banda según su concentración media de la última hora, en µg/m³, y la estación toma la peor. Usa PM₂.₅, PM₁₀, O₃, NO₂ y SO₂; no incluye CO.",
      "Las bandas son las de la revisión de 2024 y siguen las guías de la OMS de 2021: Buena y Aceptable son sus niveles guía de largo y de corto plazo, y las siguientes se fijaron con el mismo aumento de riesgo para la salud que las metas intermedias de PM₂.₅. Por eso es mucho más estricto que el AQI de la EPA.",
      INCOMPLETO,
      "No sirve para verificar el cumplimiento de normas: la propia EEA lo aclara.",
    ],
    formula: null,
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
export const CONVERSION = {
  titulo: "De ppb a µg/m³",
  texto: [
    "Los analizadores miden los gases en ppb (partes por mil millones en volumen), y las bandas europeas están en µg/m³. El NO₂, el O₃ y el SO₂ se convierten con la condición de referencia que fija la Directiva (UE) 2024/2881, Anexo VI, sección C: 293 K (20 °C) y 101,3 kPa.",
  ],
  formula: "µg/m³ = ppb × M / Vm,   con Vm = R × T / P",
  notas: [
    "M es la masa molar del gas y R, la constante de los gases (8,314 J/(mol·K)). El material particulado ya se mide en µg/m³ y no se convierte.",
    "No es la condición del Decreto 198/GCBA/06 (25 °C y 1 atm), que es la de las normas de la Ciudad: el índice europeo usa la de su directiva.",
  ],
};
