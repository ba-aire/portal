// Lo que la vista de Cilindros muestra y ofrece, sin React.
import { describe, expect, it } from "vitest";
import type {
  Cilindro,
  MovimientoCilindro,
} from "@/lib/inventario/cilindros/models";
import {
  cambiosDeEdicion,
  conMedida,
  detalleMovimientoCilindro,
  filtrarCilindros,
  formatearFecha,
  movimientosPosiblesCilindro,
  plazoAlVencimiento,
  textoCertificado,
  textoConcentracion,
  textoNox,
  textoPlazo,
  textoVigencia,
  usoDelCilindro,
  vigencia,
} from "@/lib/inventario/cilindros/presentacion";

const CILINDRO: Cilindro = {
  cilindro_id: 2,
  numero_cilindro: "CC-123",
  parameter_code: "co",
  gas: "CO",
  concentracion: 39.8,
  unidad: "ppm",
  incertidumbre: 1,
  nox_concentracion: null,
  nox_incertidumbre: null,
  valvula_cga: "350",
  presion_llenado_psig: 2000,
  presion_minima_psig: 150,
  volumen_ft3: 144,
  numero_parte: null,
  fabricante: "Airgas",
  certificado: "CERT-9",
  certificado_el: "2026-11-12",
  vence_el: "2028-11-11",
  proveedor_id: 1,
  proveedor: "Gases Patrón S.A.",
  dias_para_vencer: 700,
  vencido: false,
  sitio_code: "catalinas",
  sitio_nombre: "La Boca",
  sitio_tipo: "cabina",
  ubicado_desde: "2026-11-03T13:00:00.000Z",
  en_uso: false,
  en_uso_desde: null,
  de_baja: false,
  de_baja_desde: null,
  alta_el: "2026-11-03T13:00:00.000Z",
  certificado_documento_id: null,
  certificado_archivo: null,
};
const c = (cambios: Partial<Cilindro>): Cilindro => ({
  ...CILINDRO,
  ...cambios,
});

const MOVIMIENTO: MovimientoCilindro = {
  movimiento_id: 9,
  tipo: "conexion",
  cilindro_id: 2,
  numero_cilindro: "CC-123",
  instante: "2026-12-01T12:00:00.000Z",
  origen_sitio_code: null,
  origen_sitio_nombre: null,
  destino_sitio_code: "catalinas",
  destino_sitio_nombre: "La Boca",
  desconecta: false,
  reemplazado_por: null,
  reemplaza_a: null,
  anula_a: null,
  motivo: "Cambio de cilindro",
  registrado_por: "ana@example.com",
  registrado_en: "2026-12-01T12:05:00.000Z",
  procedencia: "portal",
  anulado: false,
  anulable: true,
  cambios: null,
};
const m = (cambios: Partial<MovimientoCilindro>): MovimientoCilindro => ({
  ...MOVIMIENTO,
  ...cambios,
});

describe("formatos", () => {
  it("las fechas del certificado van dd/mm/aaaa, sin pasar por la zona", () => {
    expect(formatearFecha("2028-01-01")).toBe("01/01/2028");
  });

  it("la concentración con coma decimal y su unidad", () => {
    expect(textoConcentracion({ concentracion: 39.8, unidad: "ppm" })).toBe(
      "39,8 ppm",
    );
    expect(textoConcentracion({ concentracion: 450, unidad: "ppb" })).toBe(
      "450 ppb",
    );
  });
});

describe("vigencia del certificado", () => {
  it("vencido, próximo a vencer dentro de un año, o vigente", () => {
    expect(vigencia({ dias_para_vencer: -1 })).toBe("vencido");
    expect(vigencia({ dias_para_vencer: 0 })).toBe("vence_pronto");
    expect(vigencia({ dias_para_vencer: 365 })).toBe("vence_pronto");
    expect(vigencia({ dias_para_vencer: 366 })).toBe("vigente");
  });

  // Hoy es 13/12/2026: dias_para_vencer es la distancia de hoy a vence_el.
  const HOY = Date.parse("2026-12-13");
  const en = (vence_el: string) => ({
    vence_el,
    dias_para_vencer: Math.round((Date.parse(vence_el) - HOY) / 86_400_000),
  });

  it("el plazo, en días hasta dos meses y después en meses y años enteros", () => {
    expect(plazoAlVencimiento(en("2027-01-27"))).toBe("45 días");
    // 1 mes y 29 días: todavía en días, «1 mes» diría poco.
    expect(plazoAlVencimiento(en("2027-02-11"))).toBe("60 días");
    expect(plazoAlVencimiento(en("2027-02-13"))).toBe("2 meses");
    // Sin redondear para arriba: un día antes del año son 11 meses.
    expect(plazoAlVencimiento(en("2027-12-12"))).toBe("11 meses");
    expect(plazoAlVencimiento(en("2027-12-13"))).toBe("1 año");
    expect(plazoAlVencimiento(en("2028-01-17"))).toBe("1 año y 1 mes");
    expect(plazoAlVencimiento(en("2028-11-22"))).toBe("1 año y 11 meses");
    expect(plazoAlVencimiento(en("2026-08-15"))).toBe("3 meses");
    expect(plazoAlVencimiento(en("2024-10-01"))).toBe("2 años y 2 meses");
  });

  it("la línea del plazo dice si venció con palabras, no solo con color", () => {
    expect(textoPlazo(en("2026-12-13"))).toBe("Vence hoy");
    expect(textoPlazo(en("2026-12-14"))).toBe("Vence mañana");
    expect(textoPlazo(en("2026-12-12"))).toBe("Venció ayer");
    expect(textoPlazo(en("2027-01-27"))).toBe("En 45 días");
    expect(textoPlazo(en("2028-11-22"))).toBe("En 1 año y 11 meses");
    expect(textoPlazo(en("2026-08-15"))).toBe("Venció hace 3 meses");
  });

  it("el chip de la ficha: vigente, cuánto falta dentro del año, o vencido", () => {
    expect(textoVigencia(en("2026-12-12"))).toBe("Vencido");
    expect(textoVigencia(en("2026-12-13"))).toBe("Vence hoy");
    expect(textoVigencia(en("2026-12-14"))).toBe("Vence mañana");
    expect(textoVigencia(en("2027-11-08"))).toBe("Vence en 10 meses");
    expect(textoVigencia(en("2028-01-17"))).toBe("Vigente");
  });
});

describe("uso en su sitio", () => {
  it("conectado o guardado en una cabina", () => {
    expect(usoDelCilindro(c({ en_uso: true }))).toBe("conectado");
    expect(usoDelCilindro(CILINDRO)).toBe("guardado");
  });

  it("no aplica fuera de una cabina ni de baja", () => {
    expect(usoDelCilindro(c({ sitio_tipo: "service_externo" }))).toBeNull();
    expect(
      usoDelCilindro(c({ de_baja: true, sitio_code: null, sitio_tipo: null })),
    ).toBeNull();
  });
});

describe("movimientos posibles", () => {
  it("en una cabina sin conectar: conectar, trasladar o dar de baja", () => {
    expect(movimientosPosiblesCilindro(CILINDRO)).toEqual([
      "conexion",
      "traslado",
      "baja",
    ]);
  });

  it("conectado: desconectar en vez de conectar", () => {
    expect(movimientosPosiblesCilindro(c({ en_uso: true }))).toEqual([
      "desconexion",
      "traslado",
      "baja",
    ]);
  });

  it("fuera de una cabina no se conecta", () => {
    expect(
      movimientosPosiblesCilindro(c({ sitio_tipo: "service_externo" })),
    ).toEqual(["traslado", "baja"]);
  });

  it("de baja no admite nada", () => {
    expect(movimientosPosiblesCilindro(c({ de_baja: true }))).toEqual([]);
  });
});

describe("detalle de un movimiento", () => {
  it("una conexión que reemplazó a otro cilindro lo nombra", () => {
    expect(detalleMovimientoCilindro(m({ reemplaza_a: "CC-100" }))).toBe(
      "en La Boca, desconectó al CC-100",
    );
  });

  it("la desconexión provocada nombra al que lo reemplazó", () => {
    expect(
      detalleMovimientoCilindro(
        m({ tipo: "desconexion", reemplazado_por: "CC-200" }),
      ),
    ).toBe("en La Boca, lo reemplazó el CC-200");
  });

  it("un traslado dice de dónde a dónde, y si lo desconectó", () => {
    expect(
      detalleMovimientoCilindro(
        m({
          tipo: "traslado",
          origen_sitio_nombre: "La Boca",
          destino_sitio_nombre: "CIFA",
          desconecta: true,
        }),
      ),
    ).toBe("La Boca → CIFA, se desconectó");
  });

  it("una baja dice dónde estaba; una anulación, a cuál anula", () => {
    expect(
      detalleMovimientoCilindro(
        m({
          tipo: "baja",
          origen_sitio_nombre: "CIFA",
          destino_sitio_nombre: null,
        }),
      ),
    ).toBe("estaba en CIFA");
    expect(
      detalleMovimientoCilindro(
        m({ tipo: "anulacion", anula_a: 7, instante: null }),
      ),
    ).toBe("anula el #7");
  });
});

describe("filtros", () => {
  const lista = [
    c({ cilindro_id: 1, numero_cilindro: "A-1", en_uso: true }),
    c({
      cilindro_id: 2,
      numero_cilindro: "A-2",
      parameter_code: "so2",
      dias_para_vencer: -3,
      sitio_code: "cifa",
    }),
    c({ cilindro_id: 3, numero_cilindro: "A-3", dias_para_vencer: 300 }),
    c({
      cilindro_id: 4,
      numero_cilindro: "A-4",
      de_baja: true,
      sitio_code: null,
      dias_para_vencer: -400,
    }),
    c({
      cilindro_id: 5,
      numero_cilindro: "A-5",
      sitio_code: "service_externo",
      sitio_tipo: "service_externo",
    }),
  ];
  const ids = (f: Partial<Parameters<typeof filtrarCilindros>[1]>) =>
    filtrarCilindros(lista, {
      texto: "",
      sitio: null,
      gas: null,
      estado: "activos",
      ...f,
    }).map((x) => x.cilindro_id);

  it("por defecto oculta los de baja", () => {
    expect(ids({})).toEqual([1, 2, 3, 5]);
    expect(ids({ estado: "todos" })).toEqual([1, 2, 3, 4, 5]);
    expect(ids({ estado: "de_baja" })).toEqual([4]);
  });

  it("por uso: conectados, o guardados en una cabina", () => {
    expect(ids({ uso: "conectado" })).toEqual([1]);
    expect(ids({ uso: "guardado" })).toEqual([2, 3]);
  });

  it("por vigencia, sumado al estado", () => {
    expect(ids({ vigencia: "vencido" })).toEqual([2]);
    expect(ids({ vigencia: "vence_pronto" })).toEqual([3]);
    expect(ids({ vigencia: "vigente" })).toEqual([1, 5]);
    expect(ids({ vigencia: "vencido", estado: "todos" })).toEqual([2, 4]);
  });

  it("por sitio y por gas", () => {
    expect(ids({ sitio: "cifa" })).toEqual([2]);
    expect(ids({ gas: "so2" })).toEqual([2]);
  });

  it("el texto busca en número, certificado y proveedor, sin tildes", () => {
    expect(ids({ texto: "a-3" })).toEqual([3]);
    expect(ids({ texto: "PATRON" })).toEqual([1, 2, 3, 5]);
    expect(ids({ texto: "cert-9" })).toEqual([1, 2, 3, 5]);
  });
});

describe("los datos del certificado y del cilindro (data V33)", () => {
  it("la concentración con su incertidumbre, o sin ella si es anterior a V33", () => {
    expect(
      textoCertificado({
        concentracion: 3998,
        unidad: "ppm",
        incertidumbre: 0.5,
      }),
    ).toBe("3.998 ppm ± 0,5 %");
    expect(
      textoCertificado({
        concentracion: 39.8,
        unidad: "ppm",
        incertidumbre: null,
      }),
    ).toBe("39,8 ppm");
  });

  it("el NOx certificado, de referencia o ninguno", () => {
    const nox = { unidad: "ppm", nox_concentracion: 80.3 };
    expect(textoNox({ ...nox, nox_incertidumbre: 1.4 })).toBe(
      "80,3 ppm ± 1,4 %",
    );
    expect(textoNox({ ...nox, nox_incertidumbre: null })).toBe(
      "80,3 ppm, de referencia",
    );
    expect(
      textoNox({
        unidad: "ppm",
        nox_concentracion: null,
        nox_incertidumbre: null,
      }),
    ).toBeNull();
  });

  it("presiones y volumen con su unidad", () => {
    expect(conMedida(2215, "psig")).toBe("2.215 psig");
    expect(conMedida(83.4, "ft³")).toBe("83,4 ft³");
    expect(conMedida(null, "psig")).toBeNull();
  });
});

describe("una edición de datos (data V33)", () => {
  const edicion = m({
    tipo: "edicion",
    instante: null,
    anulable: false,
    cambios: {
      vence_el: ["2027-11-08", "2028-11-08"],
      concentracion: [4005, 4012],
      presion_llenado_psig: [null, 2000],
      valvula_cga: ["350", "660"],
      fabricante: ["Airgas", null],
    },
  });

  it("dice qué cambió, en el orden de la ficha y con el formato de cada dato", () => {
    expect(cambiosDeEdicion(edicion)).toEqual([
      { campo: "Concentración", antes: "4.005", despues: "4.012" },
      { campo: "Vence el", antes: "08/11/2027", despues: "08/11/2028" },
      { campo: "Fabricante", antes: "Airgas", despues: "—" },
      { campo: "Válvula", antes: "CGA 350", despues: "CGA 660" },
      { campo: "Presión de llenado", antes: "—", despues: "2.000 psig" },
    ]);
  });

  it("en una línea, para el detalle del movimiento", () => {
    expect(
      detalleMovimientoCilindro(
        m({ tipo: "edicion", cambios: { certificado: ["A-1", "A-2"] } }),
      ),
    ).toBe("Certificado: A-1 → A-2");
  });

  it("los demás movimientos no tienen cambios", () => {
    expect(cambiosDeEdicion(MOVIMIENTO)).toEqual([]);
  });
});
