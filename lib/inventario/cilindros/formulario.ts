import type { Requisito } from "@/lib/faltante";
import type { Cilindro } from "./models";

// Los datos de un cilindro como se escriben en el formulario, del alta y de la
// edición (data V33): todo texto, como lo tienen los campos. Acá se leen los
// números (con coma o punto), se arma el pedido y se dice qué falta, en orden.
// La base vuelve a validar todo y su mensaje es el que se ve si algo se escapa.

export type DatosFormulario = {
  numeroCilindro: string;
  concentracion: string;
  unidad: string;
  incertidumbre: string;
  nox: string;
  noxIncertidumbre: string;
  certificado: string;
  certificadoEl: string;
  venceEl: string;
  proveedor: number | null;
  fabricante: string;
  valvula: string;
  presionLlenado: string;
  presionMinima: string;
  volumen: string;
  numeroParte: string;
};

export function datosVacios(): DatosFormulario {
  return {
    numeroCilindro: "",
    concentracion: "",
    unidad: "ppm",
    incertidumbre: "",
    nox: "",
    noxIncertidumbre: "",
    certificado: "",
    certificadoEl: "",
    venceEl: "",
    proveedor: null,
    fabricante: "",
    valvula: "",
    presionLlenado: "",
    presionMinima: "",
    volumen: "",
    numeroParte: "",
  };
}

/** Un número como se escribe en el campo: con coma decimal. */
function enCampo(n: number | null) {
  return n === null ? "" : String(n).replace(".", ",");
}

/** Los datos de un cilindro, para empezar a editarlos. */
export function datosDelCilindro(c: Cilindro): DatosFormulario {
  return {
    numeroCilindro: c.numero_cilindro,
    concentracion: enCampo(c.concentracion),
    unidad: c.unidad,
    incertidumbre: enCampo(c.incertidumbre),
    nox: enCampo(c.nox_concentracion),
    noxIncertidumbre: enCampo(c.nox_incertidumbre),
    certificado: c.certificado,
    certificadoEl: c.certificado_el,
    venceEl: c.vence_el,
    proveedor: c.proveedor_id,
    fabricante: c.fabricante ?? "",
    valvula: c.valvula_cga ?? "",
    presionLlenado: enCampo(c.presion_llenado_psig),
    presionMinima: enCampo(c.presion_minima_psig),
    volumen: enCampo(c.volumen_ft3),
    numeroParte: c.numero_parte ?? "",
  };
}

/** Un número escrito con coma o punto, o null si está vacío o es inválido. */
export function numero(s: string): number | null {
  if (s.trim() === "") return null;
  const n = Number(s.replace(",", "."));
  return Number.isFinite(n) ? n : null;
}

/** Escrito y no es un número mayor que cero. */
const mal = (texto: string, n: number | null) =>
  texto.trim() !== "" && (n === null || n <= 0);
const porcentajeMal = (texto: string, n: number | null) =>
  mal(texto, n) || (n !== null && n >= 100);

export type Revision = {
  /** Lo que falta o está mal, en el orden de los campos. */
  requisitos: Requisito[];
  /** Los datos como van a la API (sin gas, sitio, instante ni motivo). */
  pedido: {
    numero_cilindro: string;
    concentracion: number | null;
    unidad: string;
    incertidumbre: number | null;
    nox_concentracion: number | null;
    nox_incertidumbre: number | null;
    certificado: string;
    certificado_el: string;
    vence_el: string;
    proveedor_id: number | null;
    fabricante: string | null;
    valvula_cga: string | null;
    presion_llenado_psig: number | null;
    presion_minima_psig: number | null;
    volumen_ft3: number | null;
    numero_parte: string | null;
  };
  /** Para marcar el campo con su error, además del aviso del botón. */
  fechasMal: boolean;
  presionesMal: boolean;
};

/**
 * Revisa los datos. `gas` decide si va el NOx (solo en uno de NO; en otro no
 * se manda). La incertidumbre y la válvula son obligatorias salvo en la
 * edición de un cilindro de antes de V33 que no las tenía: ahí se pueden dejar
 * vacías (la base no deja borrarlas si las tenía).
 */
export function revisarDatos(
  d: DatosFormulario,
  {
    gas,
    exigirIncertidumbre = true,
    exigirValvula = true,
  }: { gas: string; exigirIncertidumbre?: boolean; exigirValvula?: boolean },
): Revision {
  const conc = numero(d.concentracion);
  const inc = numero(d.incertidumbre);
  const esNo = gas === "no";
  const nox = esNo ? numero(d.nox) : null;
  const noxInc = esNo ? numero(d.noxIncertidumbre) : null;
  const llenado = numero(d.presionLlenado);
  const minima = numero(d.presionMinima);
  const volumen = numero(d.volumen);
  const valvula = d.valvula.trim();
  const fechasMal =
    d.certificadoEl !== "" && d.venceEl !== "" && d.venceEl <= d.certificadoEl;
  const presionesMal = llenado !== null && minima !== null && minima >= llenado;

  const requisitos: Requisito[] = [
    [d.numeroCilindro.trim() !== "", "Escribí el número de cilindro."],
    [conc !== null, "Escribí la concentración."],
    [
      conc === null || conc > 0,
      "La concentración tiene que ser mayor que cero.",
    ],
    [
      inc !== null || !exigirIncertidumbre,
      "Escribí la incertidumbre de la concentración, en %.",
    ],
    [
      !porcentajeMal(d.incertidumbre, inc),
      "La incertidumbre tiene que ser mayor que 0 y menor que 100 %.",
    ],
    [
      !esNo || !mal(d.nox, nox),
      "La concentración de NOx tiene que ser mayor que cero.",
    ],
    [
      !esNo || !porcentajeMal(d.noxIncertidumbre, noxInc),
      "La incertidumbre del NOx tiene que ser mayor que 0 y menor que 100 %.",
    ],
    [
      noxInc === null || nox !== null,
      "La incertidumbre del NOx va con su concentración: escribí el NOx.",
    ],
    [d.certificado.trim() !== "", "Escribí el número de certificado."],
    [d.certificadoEl !== "", "Falta la fecha del certificado."],
    [d.venceEl !== "", "Falta la fecha de vencimiento."],
    [
      !fechasMal,
      "El vencimiento tiene que ser posterior a la fecha del certificado.",
    ],
    [
      /^\d{3}$/.test(valvula) || (valvula === "" && !exigirValvula),
      "Escribí la válvula: el número CGA de tres cifras.",
    ],
    [
      !mal(d.presionLlenado, llenado),
      "La presión de llenado tiene que ser mayor que cero.",
    ],
    [
      !mal(d.presionMinima, minima),
      "La presión mínima de uso tiene que ser mayor que cero.",
    ],
    [
      !presionesMal,
      "La presión mínima de uso tiene que ser menor que la de llenado.",
    ],
    [!mal(d.volumen, volumen), "El volumen tiene que ser mayor que cero."],
  ];

  return {
    requisitos,
    pedido: {
      numero_cilindro: d.numeroCilindro.trim(),
      concentracion: conc,
      unidad: d.unidad,
      incertidumbre: inc,
      nox_concentracion: nox,
      nox_incertidumbre: noxInc,
      certificado: d.certificado.trim(),
      certificado_el: d.certificadoEl,
      vence_el: d.venceEl,
      proveedor_id: d.proveedor,
      fabricante: d.fabricante.trim() || null,
      valvula_cga: valvula || null,
      presion_llenado_psig: llenado,
      presion_minima_psig: minima,
      volumen_ft3: volumen,
      numero_parte: d.numeroParte.trim() || null,
    },
    fechasMal,
    presionesMal,
  };
}

/**
 * Si los datos escritos son los mismos que tiene el cilindro: la base rechaza
 * una edición que no cambia nada, y el botón lo dice antes.
 */
export function sinCambios(d: DatosFormulario, c: Cilindro) {
  const { pedido } = revisarDatos(d, { gas: c.parameter_code });
  const antes = revisarDatos(datosDelCilindro(c), {
    gas: c.parameter_code,
  }).pedido;
  return JSON.stringify(pedido) === JSON.stringify(antes);
}

/** Los fabricantes que ya se escribieron, para sugerirlos: sin repetir. */
export function fabricantesConocidos(
  cilindros: Pick<Cilindro, "fabricante">[],
) {
  const vistos = new Map<string, string>();
  for (const { fabricante } of cilindros) {
    const f = fabricante?.trim();
    if (f && !vistos.has(f.toLowerCase())) vistos.set(f.toLowerCase(), f);
  }
  return [...vistos.values()].sort((a, b) => a.localeCompare(b, "es"));
}
