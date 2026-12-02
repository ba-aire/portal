/**
 * @file Qué frente dibuja cada modelo de dim.models (BAIRE-93).
 *
 * La clave es `MARCA_MODELO` exactamente como en dim.models (R__dim_seed_models
 * en ba-aire/data). Un modelo que no está acá se dibuja con el frente genérico:
 * sumar uno es una entrada de configuración, y una familia de chasis nueva es
 * un componente en chasis.tsx y otro en pantalla.tsx.
 */

export type ModeloFrente =
  | {
      familia: "thermo";
      nombre: string;
      titulo: string;
      subtitulo: string;
      /** Texto del sello EPA; sin sello si falta. */
      metodoEpa?: string;
    }
  | {
      familia: "serinus";
      nombre: string;
      modelo: string;
      gas: string;
      marca: string;
      colorMarca: string;
    }
  | { familia: "teledyne"; nombre: string; etiqueta: string }
  | { familia: "bam"; nombre: string };

export const MODELOS_FRENTE: Record<string, ModeloFrente> = {
  THERMO_42i: {
    familia: "thermo",
    nombre: "Thermo 42i",
    titulo: "Model 42i",
    subtitulo: "NO-NO₂-NOₓ Analyzer",
    metodoEpa: "Reference Method",
  },
  THERMO_48i: {
    familia: "thermo",
    nombre: "Thermo 48i",
    titulo: "Model 48i",
    subtitulo: "CO Analyzer",
    metodoEpa: "Reference Method",
  },
  THERMO_5014i: {
    familia: "thermo",
    nombre: "Thermo 5014i",
    titulo: "Model 5014i",
    subtitulo: "Continuous Particulate Monitor",
    metodoEpa: "Equivalent Method",
  },
  ECOTECH_SERINUS10: {
    familia: "serinus",
    nombre: "Ecotech Serinus 10",
    modelo: "Serinus 10",
    gas: "O₃",
    marca: "Ecotech",
    colorMarca: "#8a4fc0",
  },
  ACOEM_SERINUS30: {
    familia: "serinus",
    nombre: "Acoem Serinus 30",
    modelo: "Serinus 30",
    gas: "CO",
    marca: "acoem",
    colorMarca: "#f26b1d",
  },
  ACOEM_SERINUS40: {
    familia: "serinus",
    nombre: "Acoem Serinus 40",
    modelo: "Serinus 40",
    gas: "NOₓ",
    marca: "acoem",
    colorMarca: "#f26b1d",
  },
  TELEDYNE_T100u: {
    familia: "teledyne",
    nombre: "Teledyne T100U",
    etiqueta: "SO₂ ANALYZER - MODEL T100U",
  },
  ECOTECH_BAM1020: { familia: "bam", nombre: "Ecotech BAM 1020" },
};
