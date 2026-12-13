// La forma de los pedidos de cilindros: lo que se rechaza antes de ir a la base.
import { describe, expect, it } from "vitest";
import {
  AltaCilindroSchema,
  ArchivoPdfSchema,
  CertificadoSchema,
  EdicionCilindroSchema,
  MAX_PDF_BYTES,
  MovimientoCilindroSchema,
} from "@/lib/inventario/cilindros/models";
import {
  ProveedorSchema,
  proveedoresDe,
  type Rubro,
} from "@/lib/inventario/proveedores/models";

const PDF = new TextEncoder().encode("%PDF-1.4\n...");
const ALTA = {
  numero_cilindro: " CC-123 ",
  gas: "co",
  concentracion: 40.1,
  unidad: "ppm",
  incertidumbre: 1,
  certificado: "CERT-9",
  certificado_el: "2026-11-01",
  vence_el: "2028-11-01",
  proveedor_id: 3,
  valvula_cga: "350",
  sitio: "catalinas",
  instante: "2026-12-01T10:00:00-03:00",
  motivo: "Llega del proveedor con su certificado",
};
const error = (r: {
  success: boolean;
  error?: { issues: { message: string }[] };
}) => r.error?.issues[0].message;

describe("alta de un cilindro", () => {
  it("acepta un alta completa, sin PDF y sin proveedor", () => {
    const r = AltaCilindroSchema.safeParse({ ...ALTA, proveedor_id: null });
    expect(r.success).toBe(true);
    expect(r.data?.numero_cilindro).toBe("CC-123");
  });

  it("acepta el PDF del certificado", () => {
    const r = AltaCilindroSchema.safeParse({
      ...ALTA,
      pdf: { nombre: "cert.pdf", contenido: PDF },
    });
    expect(r.success).toBe(true);
  });

  it("solo co, no o so2, en ppm o ppb", () => {
    expect(AltaCilindroSchema.safeParse({ ...ALTA, gas: "o3" }).success).toBe(
      false,
    );
    expect(
      AltaCilindroSchema.safeParse({ ...ALTA, unidad: "ug/m3" }).success,
    ).toBe(false);
  });

  it("el vencimiento después de la certificación", () => {
    const r = AltaCilindroSchema.safeParse({
      ...ALTA,
      vence_el: "2026-11-01",
    });
    expect(error(r)).toBe(
      "El vencimiento tiene que ser posterior a la certificación",
    );
  });

  it("número, certificado, concentración y motivo", () => {
    expect(
      error(AltaCilindroSchema.safeParse({ ...ALTA, numero_cilindro: " " })),
    ).toBe("Falta el número de cilindro");
    expect(
      error(AltaCilindroSchema.safeParse({ ...ALTA, concentracion: 0 })),
    ).toBe("La concentración tiene que ser positiva");
    expect(
      AltaCilindroSchema.safeParse({ ...ALTA, motivo: "corto" }).success,
    ).toBe(false);
    expect(
      AltaCilindroSchema.safeParse({ ...ALTA, certificado_el: "1/11/2026" })
        .success,
    ).toBe(false);
  });
});

describe("los datos del certificado y del cilindro (data V33)", () => {
  it("la incertidumbre es obligatoria, mayor que 0 y menor que 100", () => {
    const { incertidumbre: _, ...sin } = ALTA;
    expect(error(AltaCilindroSchema.safeParse(sin))).toBe(
      "Falta la incertidumbre de la concentración",
    );
    expect(
      error(AltaCilindroSchema.safeParse({ ...ALTA, incertidumbre: 100 })),
    ).toBe("La incertidumbre tiene que ser menor que 100 %");
  });

  it("la válvula es un CGA de tres cifras", () => {
    expect(
      AltaCilindroSchema.safeParse({ ...ALTA, valvula_cga: " 660 " }).data
        ?.valvula_cga,
    ).toBe("660");
    expect(
      error(AltaCilindroSchema.safeParse({ ...ALTA, valvula_cga: "CGA350" })),
    ).toBe("La válvula es un número CGA de tres cifras");
  });

  it("el NOx solo en un cilindro de NO, y su incertidumbre con él", () => {
    expect(
      error(AltaCilindroSchema.safeParse({ ...ALTA, nox_concentracion: 80 })),
    ).toBe("El NOx solo va en un cilindro de NO");
    const no = { ...ALTA, gas: "no" };
    expect(
      AltaCilindroSchema.safeParse({
        ...no,
        nox_concentracion: 80.3,
        nox_incertidumbre: 1.4,
      }).success,
    ).toBe(true);
    expect(
      error(AltaCilindroSchema.safeParse({ ...no, nox_incertidumbre: 1.4 })),
    ).toBe("La incertidumbre del NOx va con su concentración");
  });

  it("la presión mínima, menor que la de llenado", () => {
    expect(
      error(
        AltaCilindroSchema.safeParse({
          ...ALTA,
          presion_llenado_psig: 150,
          presion_minima_psig: 150,
        }),
      ),
    ).toBe("La presión mínima de uso tiene que ser menor que la de llenado");
    expect(
      error(AltaCilindroSchema.safeParse({ ...ALTA, volumen_ft3: 0 })),
    ).toBe("El volumen tiene que ser mayor que cero");
  });
});

describe("la edición de los datos (data V33)", () => {
  const { gas: _g, sitio: _s, instante: _i, ...EDICION } = ALTA;

  it("acepta los datos sin gas, sitio ni instante, y recorta el fabricante", () => {
    const r = EdicionCilindroSchema.safeParse({
      ...EDICION,
      fabricante: " Airgas ",
    });
    expect(r.success).toBe(true);
    expect(r.data?.fabricante).toBe("Airgas");
    expect(r.data).not.toHaveProperty("gas");
  });

  it("deja la incertidumbre y la válvula vacías (un cilindro de antes de V33)", () => {
    expect(
      EdicionCilindroSchema.safeParse({
        ...EDICION,
        incertidumbre: null,
        valvula_cga: null,
      }).success,
    ).toBe(true);
  });

  it("con las mismas reglas que el alta", () => {
    expect(
      error(
        EdicionCilindroSchema.safeParse({
          ...EDICION,
          vence_el: "2026-11-01",
        }),
      ),
    ).toMatch(/vencimiento/i);
    expect(
      error(EdicionCilindroSchema.safeParse({ ...EDICION, motivo: "corto" })),
    ).toBeDefined();
  });
});

describe("el PDF", () => {
  it("rechaza lo que no empieza con %PDF-", () => {
    const r = ArchivoPdfSchema.safeParse({
      nombre: "cert.pdf",
      contenido: new TextEncoder().encode("hola"),
    });
    expect(error(r)).toBe("El archivo no es un PDF");
  });

  it("rechaza más de 10 MB", () => {
    const grande = new Uint8Array(MAX_PDF_BYTES + 1);
    grande.set(PDF);
    expect(
      error(ArchivoPdfSchema.safeParse({ nombre: "x.pdf", contenido: grande })),
    ).toBe("El PDF pesa más de 10 MB");
  });

  it("adjuntar un certificado pide el PDF y el motivo", () => {
    expect(
      CertificadoSchema.safeParse({
        pdf: { nombre: "c.pdf", contenido: PDF },
        motivo: "El certificado escaneado",
      }).success,
    ).toBe(true);
    expect(
      CertificadoSchema.safeParse({
        pdf: null,
        motivo: "El certificado escaneado",
      }).success,
    ).toBe(false);
  });
});

describe("movimientos", () => {
  const base = {
    cilindro_id: 2,
    instante: "2026-12-01T10:00:00-03:00",
    motivo: "Cambio de cilindro de CO",
  };

  it("un traslado necesita el sitio; los demás no", () => {
    expect(
      MovimientoCilindroSchema.safeParse({ tipo: "traslado", ...base }).success,
    ).toBe(false);
    expect(
      MovimientoCilindroSchema.safeParse({
        tipo: "traslado",
        sitio: "cifa",
        ...base,
      }).success,
    ).toBe(true);
    for (const tipo of ["conexion", "desconexion", "baja"]) {
      expect(
        MovimientoCilindroSchema.safeParse({ tipo, ...base }).success,
      ).toBe(true);
    }
  });

  it("rechaza otro tipo y un instante sin zona", () => {
    expect(
      MovimientoCilindroSchema.safeParse({ tipo: "instalacion", ...base })
        .success,
    ).toBe(false);
    expect(
      MovimientoCilindroSchema.safeParse({
        tipo: "conexion",
        ...base,
        instante: "2026-12-01T10:00",
      }).success,
    ).toBe(false);
  });
});

describe("proveedores", () => {
  it("provee cilindros, repuestos o mantenimiento", () => {
    const p = { nombre: "Gases S.A.", provee_cilindros: true };
    expect(
      ProveedorSchema.safeParse({ ...p, provee_repuestos: false }).success,
    ).toBe(true);
    const nada = { ...p, provee_cilindros: false, provee_repuestos: false };
    expect(error(ProveedorSchema.safeParse(nada))).toBe(
      "Un proveedor provee cilindros, repuestos o mantenimiento",
    );
    expect(
      ProveedorSchema.safeParse({ ...nada, provee_mantenimiento: true })
        .success,
    ).toBe(true);
  });

  it("los de un rubro, por nombre", () => {
    const de = (nombre: string, c: boolean, r: boolean, m: boolean) => ({
      proveedor_id: nombre.length,
      nombre,
      provee_cilindros: c,
      provee_repuestos: r,
      provee_mantenimiento: m,
    });
    const todos = [
      de("Service Sur", false, false, true),
      de("Gases", true, false, false),
      de("Ármica", false, true, true),
    ];
    const nombres = (r: Rubro) => proveedoresDe(todos, r).map((p) => p.nombre);
    expect(nombres("mantenimiento")).toEqual(["Ármica", "Service Sur"]);
    expect(nombres("cilindros")).toEqual(["Gases"]);
    expect(nombres("repuestos")).toEqual(["Ármica"]);
  });

  it("un nombre de al menos 2 caracteres", () => {
    expect(
      ProveedorSchema.safeParse({
        nombre: " X ",
        provee_cilindros: true,
        provee_repuestos: false,
      }).success,
    ).toBe(false);
  });
});
