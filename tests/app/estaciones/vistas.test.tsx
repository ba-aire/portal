// Lo que dicen las dos vistas de /estaciones según los equipos de la estación y
// su estado (BAIRE-164).
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { Cabina } from "@/app/(main)/estaciones/components/cabina";
import { TONO } from "@/app/(main)/estaciones/components/estado";
import {
  altoCilindros,
  CilindrosConectados,
} from "@/app/(main)/estaciones/components/frentes/cilindros";
import { FrenteDavis } from "@/app/(main)/estaciones/components/frentes/davis";
import {
  datosDeFicha,
  nombreEquipo,
  urlFicha,
} from "@/app/(main)/estaciones/components/frentes/ficha";
import {
  abreHaciaArriba,
  enDosColumnas,
  GrillaFrentes,
} from "@/app/(main)/estaciones/components/grilla-frentes";
import { Lecturas } from "@/app/(main)/estaciones/components/lecturas";
import { Meteorologica } from "@/app/(main)/estaciones/components/meteorologica";
import { COLOR_VENCIMIENTO } from "@/app/(main)/estaciones/components/vencimiento";
import { tarjetasDeEstacion } from "@/lib/location/frentes";
import type {
  CilindroConectado,
  InstrumentoVigente,
} from "@/lib/location/instrumentos";
import type { FullLocationData } from "@/lib/location/models";

vi.mock("next/font/google", () => {
  const fuente = () => ({ variable: "", className: "" });
  return { Share_Tech_Mono: fuente, VT323: fuente, Archivo_Black: fuente };
});

const AHORA = new Date("2026-12-22T14:20:05.000Z");

function datos(parcial: Record<string, unknown> = {}): FullLocationData {
  return {
    location: "centenario",
    timestamps: {},
    freshness: {},
    latest_time: AHORA,
    ...parcial,
  } as unknown as FullLocationData;
}

const nox: InstrumentoVigente = {
  measurement: "nox",
  marca: "THERMO",
  modelo: "42i",
  serie: "CM1",
  ficha: {
    instrument_id: 7,
    desde: "2026-10-01T15:00:00.000Z",
    rango_operativo: 1000,
    rango_unidad: "ppb",
    limite_deteccion: 0.4,
    limite_deteccion_unidad: "ppb",
    mantenimiento: {
      tipo: "Preventivo",
      inicio: "2026-12-04T15:00:00.000Z",
      abierto: false,
    },
  },
};
const conNox = (status: string) =>
  datos({
    timestamps: { nox: AHORA },
    no_mean: 8.4,
    no2_mean: 17.9,
    nox_mean: 26.3,
    nox_mean_status: status,
  });
const lecturas = (i: InstrumentoVigente[], d: FullLocationData) =>
  renderToStaticMarkup(
    <Lecturas
      tarjetas={tarjetasDeEstacion(i, d)}
      historia={null}
      dias={null}
      ahora={AHORA.getTime()}
    />,
  );

describe("Lecturas", () => {
  it.each([
    ["k", "ok"],
    ["z", "calibracion"],
    ["a", "alarma"],
  ] as const)("con status %s, el valor lleva el color de %s", (status, e) => {
    const html = lecturas([nox], conNox(status));
    expect(html).toMatch(
      new RegExp(`style="color:${TONO[e].valor}"[^>]*>17,9<`),
    );
  });

  it("el de NOₓ da tres tarjetas y arranca con NO₂ elegida", () => {
    const html = lecturas([nox], conNox("k"));
    expect(html.match(/aria-pressed/g)?.length).toBeGreaterThanOrEqual(3);
    expect(html).toContain("Monóxido de nitrógeno");
    expect(html).toContain("17,9");
    // La elegida se nombra entera para un lector de pantalla; sin tooltip.
    const elegida = html.match(
      /<button[^>]*aria-pressed="true"[^>]*>.*?<\/button>/,
    )?.[0];
    expect(elegida).toContain("Dióxido de nitrógeno");
    expect(elegida).not.toContain("title=");
    // Solo ella lleva el borde del color de su estado.
    const { borde } = TONO.ok;
    expect(elegida).toContain(borde);
    expect(html.split(borde)).toHaveLength(2);
    expect(html).not.toContain("Alarma");
  });

  it("en alarma lo dice, no solo con el color", () => {
    expect(lecturas([nox], conNox("a"))).toContain("Alarma equipo");
  });

  it.each([
    ["z", "calibracion"],
    ["a", "alarma"],
  ] as const)(
    "con status %s, la pastilla y el borde de la elegida son del color de %s",
    (status, e) => {
      const html = lecturas([nox], conNox(status));
      expect(html.split(TONO[e].borde)).toHaveLength(2);
      expect(html).not.toContain(TONO.ok.borde);
      expect(html).toContain(TONO[e].pastilla);
      // Solo se mueve la alarma, y no para quien pidió menos movimiento.
      expect(html.includes("animate-halo")).toBe(e === "alarma");
      expect(html.split("animate-halo")).toHaveLength(
        html.split(/animate-halo[^"]*motion-reduce:hidden/).length,
      );
    },
  );

  it("una sola lectura lleva su tarjeta, que no elige nada", () => {
    const html = lecturas(
      [{ ...nox, measurement: "o3", modelo: "49i" }],
      datos({ timestamps: { o3: AHORA }, o3_mean: 21.7, o3_mean_status: "k" }),
    );
    expect(html).toContain("21,7");
    expect(html).toContain("11:20:05");
    expect(html).toMatch(/<div class="[^"]*container:tarjeta/);
    expect(html).not.toMatch(/<button[^>]*container:tarjeta/);
  });

  it("un equipo que no transmite queda a la vista", () => {
    const html = lecturas([nox], datos());
    expect(html).toContain("Sin lectura en los últimos 15 min");
    expect(html).toContain("—");
  });
});

describe("ficha del equipo", () => {
  it("el nombre, con los modelos sin frente propio y sin registrar", () => {
    expect(nombreEquipo(nox)).toBe("Thermo 42i");
    expect(nombreEquipo({ ...nox, marca: "HORIBA", modelo: "APNA-370" })).toBe(
      "Horiba APNA-370",
    );
    expect(nombreEquipo(null)).toBe("Sin registrar");
  });

  it("los datos del inventario", () => {
    expect(datosDeFicha(nox, { conLimite: true })).toEqual([
      ["N.º de serie", "CM1"],
      ["En la estación desde", "01/10/2026"],
      ["Último mantenimiento", "Preventivo · 04/12/2026"],
      ["Rango", "0 a 1.000 ppb"],
      ["Límite de detección", "0,4 ppb"],
    ]);
    expect(urlFicha(nox)).toBe("/inventario/equipos/7");
    expect(urlFicha(null)).toBe("/inventario/equipos");
  });

  it("si no se pudo leer la ficha, queda el número de serie", () => {
    expect(datosDeFicha({ ...nox, ficha: undefined })).toEqual([
      ["N.º de serie", "CM1"],
    ]);
  });
});

describe("Frentes", () => {
  it("dos columnas desde cuatro equipos; la última fila abre hacia arriba", () => {
    expect([1, 3, 4, 6].map(enDosColumnas)).toEqual([false, false, true, true]);
    expect([0, 1, 2, 3, 4].map((i) => abreHaciaArriba(i, 5))).toEqual([
      false,
      false,
      false,
      false,
      true,
    ]);
  });

  it("el link dice el equipo, sus valores y su estado, y va a la ficha", () => {
    const html = renderToStaticMarkup(
      <GrillaFrentes
        tarjetas={tarjetasDeEstacion([nox], conNox("a"))}
        historia={null}
      />,
    );
    expect(html).toContain(
      'aria-label="Thermo 42i: NO 8,4 ppb, NO₂ 17,9 ppb, NOₓ 26,3 ppb. Estado: Alarma equipo. Ver la ficha"',
    );
    expect(html).toContain('href="/inventario/equipos/7"');
    expect(html).toContain("fr--alarma");
  });

  it("la consola Davis: sus datos, o guiones y desde cuándo no transmite", () => {
    const davis = (viva: boolean, d: FullLocationData) =>
      renderToStaticMarkup(
        <FrenteDavis data={d} instrumento={null} viva={viva} ultima={AHORA} />,
      );
    const viva = davis(true, datos({ temp_mean: 16.6, dv_mean: 80 }));
    expect(viva).toContain("16,6");
    expect(viva).toContain("80° E");
    expect(viva).toContain("11:20:05");
    const muda = davis(false, datos());
    expect(muda).toContain("SIN DATOS");
    expect(muda).toContain("desde 11:20");
    expect(muda).toContain("--");
  });

  it.each([
    [25.2, null],
    [30, null],
    [31.4, "ALTA"],
    [18, "BAJA"],
  ])("la consola Davis, con la cabina a %s °C: %s", (t, aviso) => {
    const html = renderToStaticMarkup(
      <FrenteDavis
        data={datos({ temp_in_mean: t, hr_in_mean: 45 })}
        instrumento={null}
        viva
        ultima={AHORA}
      />,
    );
    expect(html).toContain("HUM. CABINA");
    expect(html).toContain(aviso ? `TEMP. CABINA ${aviso}` : "TEMP. CABINA<");
    expect(html.includes("dv-invertido")).toBe(aviso !== null);
  });
});

describe("Meteorológica", () => {
  const meteo = (parcial: Record<string, unknown>) =>
    renderToStaticMarkup(
      <Meteorologica
        data={datos({
          freshness: { meteo: "fresh" },
          timestamps: { meteo: AHORA },
          ...parcial,
        })}
        instrumentos={[]}
        ahora={AHORA.getTime()}
        frente={false}
      />,
    ).replace(/<[^>]+>/g, "");

  it("el viento, con de dónde viene en palabras, y los demás datos", () => {
    const texto = meteo({
      temp_mean: 16.6,
      vv_mean: 8.2,
      dv_mean: 80,
      uv_mean: 9,
    });
    expect(texto).toContain("Viento8,2m/sDel este · 80°");
    expect(texto).toContain("Temperatura16,6 °C");
    expect(texto).toContain("Índice UV9");
  });

  it("sin un dato va una raya, sin unidad; sin dirección, se dice", () => {
    const texto = meteo({ temp_mean: 16.6 });
    expect(texto).toContain("Viento—Sin dirección");
    expect(texto).toContain("Humedad—Presión—");
  });
});

describe("Cabina", () => {
  const cilindro: CilindroConectado = {
    cilindro_id: 4,
    parametro: "co",
    concentracion: 4005,
    unidad: "ppm",
    vence_el: "2027-12-22",
    dias_para_vencer: 365,
  };
  const cabina = (i: InstrumentoVigente[] | null, d: FullLocationData) =>
    renderToStaticMarkup(
      <Cabina
        data={d}
        instrumentos={i}
        tarjetas={tarjetasDeEstacion(i ?? [], d)}
        cilindros={[cilindro]}
      />,
    );

  it("lista los equipos que miden, con su estado, y los cilindros conectados", () => {
    const html = cabina([nox], conNox("a"));
    expect(html).toContain("Equipos midiendo");
    expect(html).toContain('href="/inventario/equipos/7"');
    expect(html).toContain("Thermo 42i");
    expect(html).toContain("Alarma");
    expect(html).toContain("Cilindros conectados");
    expect(html).toContain('href="/inventario/cilindros/4"');
  });

  it("en Frentes, los cilindros van dibujados y cada uno lleva a su ficha", () => {
    const html = renderToStaticMarkup(
      <CilindrosConectados
        cilindros={[
          cilindro,
          { ...cilindro, cilindro_id: 5, parametro: "no", dias_para_vencer: 0 },
          {
            ...cilindro,
            cilindro_id: 6,
            parametro: "so2",
            dias_para_vencer: -3,
          },
        ]}
      />,
    );
    expect(html.match(/<svg/g)).toHaveLength(3);
    for (const id of [4, 5, 6])
      expect(html).toContain(`href="/inventario/cilindros/${id}"`);
    expect(html).toContain("Cilindro de CO, 4.005 ppm, vence en 1 año.");
    expect(html).toContain("Cilindro de NO, 4.005 ppm, vence hoy.");
    expect(html).toContain("Cilindro de SO₂, 4.005 ppm, vencido.");
    expect(html).toContain(COLOR_VENCIMIENTO.vencido);
  });

  it("un plazo largo se corta antes de la «y»; sin cilindros no va la sección", () => {
    const largo = {
      ...cilindro,
      vence_el: "2028-10-22",
      dias_para_vencer: 670,
    };
    expect(
      renderToStaticMarkup(<CilindrosConectados cilindros={[largo]} />),
    ).toContain("1\u00a0año y\u00a010\u00a0meses");
    expect(renderToStaticMarkup(<CilindrosConectados cilindros={[]} />)).toBe(
      "",
    );
  });

  it("la consola deja debajo el lugar de los cilindros que hay", () => {
    expect(altoCilindros(0)).toBe("0px");
    // Uno solo lleva sus datos al costado: ocupa menos alto que dos o tres.
    expect(altoCilindros(1)).toContain("+ 32px");
    expect(altoCilindros(2)).toContain("+ 86px");
    expect(altoCilindros(3)).toBe(altoCilindros(2));
  });

  it("cuenta los que están OK, y la pastilla es solo para el que no lo está", () => {
    const ok = cabina([nox], conNox("k"));
    expect(ok).toContain("1 de 1 OK");
    expect(ok).not.toContain(TONO.ok.pastilla);
    const zero = cabina([nox], conNox("z"));
    expect(zero).toContain("0 de 1 OK");
    expect(zero).toContain(TONO.calibracion.pastilla);
  });

  it("la temperatura, con su barra, y la humedad; sin dato, una raya", () => {
    const html = cabina(
      [],
      datos({ temp_in_mean: 25.2, freshness: { meteo: "fresh" } }),
    );
    expect(html).toContain('aria-label="Se busca de 20 a 30 °C"');
    const texto = html.replace(/<[^>]+>/g, "");
    expect(texto).toContain("Temperatura25,2 °C");
    expect(texto).toContain("Humedad—");
  });

  it("sin inventario no va la lista de equipos", () => {
    const html = cabina(null, conNox("k"));
    expect(html).not.toContain("Equipos midiendo");
    expect(html).toContain("Cilindros conectados");
  });
});

describe("Una tarjeta de Lecturas", () => {
  it.each(["k", "z", "a"] as const)(
    "con status %s, blanca y con el mismo borde, salvo la elegida: ni línea ni fondo",
    (status) => {
      const html = lecturas([nox], conNox(status));
      expect(html).not.toContain("--linea");
      expect(html).not.toContain("color-mix");
      expect(html).toContain("border-border bg-white");
      // Las tres lecturas y el gráfico; la elegida cambia el borde por el de su estado.
      expect(html.match(/class="[^"]*bg-white shadow-tarjeta/g)).toHaveLength(
        4,
      );
      expect(html.split("border-border bg-white")).toHaveLength(4);
    },
  );

  it("la hora de la muestra, y el estado a la vista solo si no es OK", () => {
    const ok = lecturas([nox], conNox("k"));
    expect(ok.split("11:20:05")).toHaveLength(4);
    expect(ok.split('<span class="sr-only">Estado: OK</span>')).toHaveLength(4);
    const zero = lecturas([nox], conNox("z"));
    expect(zero.split("11:20:05")).toHaveLength(4);
    expect(zero).toContain("Zero cal");
    expect(zero).not.toContain("Estado: ");
  });

  it("el BAM dice la hora que promedió, no la de la lectura", () => {
    const html = lecturas(
      [{ ...nox, measurement: "pm10", marca: "ECOTECH", modelo: "BAM1020" }],
      datos({
        timestamps: { pm10: AHORA },
        pm10_mean: 24,
        pm10_mean_status: "k",
      }),
    );
    expect(html).toContain("10:00 · 1 h");
    expect(html).not.toContain("11:20:05");
  });
});
