// @vitest-environment node
import { describe, expect, it } from "vitest";
import {
  colorDeTexto,
  desplazamientoPopup,
  diaCerrado,
  etiquetaDeDia,
  etiquetaDeHora,
  etiquetaVentana,
  fechaLocal,
  formatoConcentracion,
  franjaHoraria,
  franjaLibre,
  HORAS_ATRAS,
  haceCuanto,
  horaEnCurso,
  horasDelSelector,
  horasDistintas,
  inicioCalendario,
  inicioDelDia,
  mesCorto,
  SEMANAS_CALENDARIO,
  semanasCalendario,
  sumarDias,
  textoTramo,
  tituloColumna,
} from "@/lib/ica/presentacion";

describe("colorDeTexto", () => {
  // Los colores de las categorías vienen de airedb. El amarillo de "Moderada"
  // es el AQI más frecuente: con texto blanco no se lee.
  it.each([
    ["#00E400", "verde EPA"],
    ["#FFFF00", "amarillo EPA"],
    ["#FF7E00", "naranja EPA"],
    ["#50F0E6", "turquesa EEA"],
    ["#F0E641", "amarillo EEA"],
  ])("texto oscuro sobre %s (%s)", (fondo) => {
    expect(colorDeTexto(fondo)).toBe("#111827");
  });

  it.each([
    ["#FF0000", "rojo EPA"],
    ["#FF5050", "rojo EEA"],
    ["#8F3F97", "violeta EPA"],
    ["#7E0023", "bordó EPA"],
    ["#960032", "bordó EEA"],
    ["#7D2181", "violeta EEA"],
  ])("texto blanco sobre %s (%s)", (fondo) => {
    expect(colorDeTexto(fondo)).toBe("#FFFFFF");
  });

  it("sin color o con uno mal formado, texto oscuro", () => {
    expect(colorDeTexto(null)).toBe("#111827");
    expect(colorDeTexto("rojo")).toBe("#111827");
  });
});

describe("franjaHoraria", () => {
  // gold rotula la hora por su inicio, en UTC. 16:00 UTC son las 13:00 de
  // Buenos Aires, y el índice de esa fila cubre hasta las 14:00.
  it("muestra la hora completa, en hora de Buenos Aires", () => {
    expect(franjaHoraria("2026-11-10T16:00:00.000Z")).toBe("13:00 a 14:00");
  });

  it("cruza la medianoche", () => {
    expect(franjaHoraria("2026-11-11T02:00:00.000Z")).toBe("23:00 a 00:00");
  });

  it("sin hora o con una inválida, null", () => {
    expect(franjaHoraria(null)).toBeNull();
    expect(franjaHoraria("no es una fecha")).toBeNull();
  });
});

describe("horaEnCurso", () => {
  it("trunca al inicio de la hora", () => {
    expect(
      horaEnCurso(new Date("2026-11-21T16:42:13.500Z")).toISOString(),
    ).toBe("2026-11-21T16:00:00.000Z");
  });

  it("una hora en punto queda igual", () => {
    expect(
      horaEnCurso(new Date("2026-11-21T16:00:00.000Z")).toISOString(),
    ).toBe("2026-11-21T16:00:00.000Z");
  });
});

describe("horasDelSelector", () => {
  const AHORA = new Date("2026-11-21T16:42:00.000Z");

  it("ofrece las HORAS_ATRAS horas completas, de la más vieja a la más nueva", () => {
    const horas = horasDelSelector(AHORA);

    expect(horas).toHaveLength(HORAS_ATRAS);
    expect(horas[0]).toBe("2026-11-19T16:00:00.000Z");
    expect(horas.at(-1)).toBe("2026-11-21T15:00:00.000Z");
  });

  // gold nunca tiene la hora en curso: ofrecerla daría siempre "sin índice".
  it("no incluye la hora en curso", () => {
    expect(horasDelSelector(AHORA)).not.toContain("2026-11-21T16:00:00.000Z");
  });

  it("van de a una hora", () => {
    const horas = horasDelSelector(AHORA).map((h) => new Date(h).getTime());
    for (let i = 1; i < horas.length; i++) {
      expect(horas[i] - horas[i - 1]).toBe(60 * 60 * 1000);
    }
  });
});

describe("haceCuanto", () => {
  const AHORA = new Date("2026-11-21T16:42:00.000Z");

  it("en singular para la hora anterior a la en curso", () => {
    expect(haceCuanto("2026-11-21T15:00:00.000Z", AHORA)).toBe("Hace 1 hora");
  });

  it("en plural para las demás", () => {
    expect(haceCuanto("2026-11-20T07:00:00.000Z", AHORA)).toBe("Hace 33 horas");
  });
});

describe("etiquetaDeHora", () => {
  // 16:00 UTC del sábado 21 son las 13:00 de Buenos Aires.
  it("el día y la franja, en hora de Buenos Aires", () => {
    expect(etiquetaDeHora("2026-11-21T16:00:00.000Z")).toBe(
      "sáb 21/11, 13:00 a 14:00",
    );
  });

  // 02:00 UTC del domingo 22 todavía es el sábado 21 en Buenos Aires.
  it("toma el día local, no el de UTC", () => {
    expect(etiquetaDeHora("2026-11-22T02:00:00.000Z")).toBe(
      "sáb 21/11, 23:00 a 00:00",
    );
  });

  it("sin hora o con una inválida, null", () => {
    expect(etiquetaDeHora(null)).toBeNull();
    expect(etiquetaDeHora("no es una fecha")).toBeNull();
  });
});

describe("horasDistintas", () => {
  it("las horas de las estaciones con índice, sin repetir, de la más nueva a la más vieja", () => {
    expect(
      horasDistintas([
        { ts_hour: "2026-11-21T14:00:00.000Z" },
        { ts_hour: null },
        { ts_hour: "2026-11-21T15:00:00.000Z" },
        { ts_hour: "2026-11-21T14:00:00.000Z" },
      ]),
    ).toEqual(["2026-11-21T15:00:00.000Z", "2026-11-21T14:00:00.000Z"]);
  });

  it("sin estaciones con índice, vacío", () => {
    expect(horasDistintas([{ ts_hour: null }])).toEqual([]);
  });
});

describe("formatoConcentracion", () => {
  it("coma decimal, un decimal y la unidad", () => {
    expect(formatoConcentracion(23.44, "ppb")).toBe("23,4 ppb");
    expect(formatoConcentracion(18, "µg/m³")).toBe("18,0 µg/m³");
  });

  it("dos decimales en ppm, donde anda el CO", () => {
    expect(formatoConcentracion(0.416, "ppm")).toBe("0,42 ppm");
  });

  it("sin unidad, solo el número", () => {
    expect(formatoConcentracion(44.81, null)).toBe("44,8");
  });

  it("miles con punto", () => {
    expect(formatoConcentracion(1234.5, "µg/m³")).toBe("1.234,5 µg/m³");
  });

  it("sin valor, null", () => {
    expect(formatoConcentracion(null, "ppb")).toBeNull();
    expect(formatoConcentracion(Number.NaN, "ppb")).toBeNull();
  });
});

describe("etiquetaVentana", () => {
  it("nombra las ventanas de gold.v_ica_horario_contaminante", () => {
    expect(etiquetaVentana("nowcast")).toBe("NowCast 12 h");
    expect(etiquetaVentana("8h")).toBe("media móvil 8 h");
    expect(etiquetaVentana("1h")).toBe("1 h");
    expect(etiquetaVentana("24h")).toBe("media 24 h");
  });

  it("una desconocida sale como viene; sin ventana, null", () => {
    expect(etiquetaVentana("3h")).toBe("3h");
    expect(etiquetaVentana(null)).toBeNull();
  });
});

describe("textoTramo", () => {
  it("un tramo cerrado, como lo imprime la tabla", () => {
    expect(textoTramo({ desde: "9.1", hasta: "35.4", abierto: false })).toBe(
      "9,1–35,4",
    );
    // Con el cero final que imprime la tabla del TAD.
    expect(textoTramo({ desde: "0.055", hasta: "0.070", abierto: false })).toBe(
      "0,055–0,070",
    );
  });

  // La EPA guarda en el último tramo la concentración del AQI 500, pero la
  // tabla lo imprime abierto.
  it("el último de la EPA, abierto con +", () => {
    expect(textoTramo({ desde: "225.5", hasta: "325.4", abierto: true })).toBe(
      "225,5+",
    );
  });

  it("el último del europeo, sin tope, con >", () => {
    expect(textoTramo({ desde: "140", hasta: null, abierto: true })).toBe(
      "> 140",
    );
  });
});

describe("tituloColumna", () => {
  it("el contaminante y su ventana", () => {
    expect(tituloColumna("O₃", "8h")).toBe("O₃ 8 h");
    expect(tituloColumna("SO₂", "24h")).toBe("SO₂ 24 h");
  });
});

describe("desplazamientoPopup", () => {
  const MAPA = { top: 100, bottom: 800, left: 0, right: 1000 };
  const caja = (top: number, bottom: number, left = 400, right = 700) => ({
    top,
    bottom,
    left,
    right,
  });

  it("un popup que ya se ve entero no mueve el mapa", () => {
    expect(desplazamientoPopup(caja(300, 600), MAPA, [])).toEqual([0, 0]);
  });

  it("cortado abajo, sube el contenido lo justo", () => {
    expect(desplazamientoPopup(caja(500, 850), MAPA, [])).toEqual([0, 58]);
  });

  it("cortado arriba, lo baja (negativo)", () => {
    expect(desplazamientoPopup(caja(50, 300), MAPA, [])).toEqual([0, -58]);
  });

  // En un teléfono el popup es casi tan ancho como el mapa y, abierto sobre
  // una estación de un costado, quedaba cortado.
  it("cortado a un costado, lo corre hacia adentro", () => {
    expect(desplazamientoPopup(caja(300, 600, -40, 260), MAPA, [])).toEqual([
      -48, 0,
    ]);
    expect(desplazamientoPopup(caja(300, 600, 800, 1030), MAPA, [])).toEqual([
      38, 0,
    ]);
  });

  // La tarjeta de la Ciudad flota arriba a la izquierda: el popup que abre
  // hacia arriba quedaba debajo de ella.
  it("esquiva una tarjeta de arriba que se le cruza", () => {
    const tarjeta = caja(112, 200, 12, 800);
    expect(desplazamientoPopup(caja(150, 450), MAPA, [tarjeta])).toEqual([
      0, -58,
    ]);
  });

  it("y una de abajo (la leyenda) lo empuja hacia arriba", () => {
    const leyenda = caja(600, 790, 12, 450);
    expect(desplazamientoPopup(caja(300, 650), MAPA, [leyenda])).toEqual([
      0, 58,
    ]);
  });

  it("ignora la tarjeta que no se cruza con el popup en horizontal", () => {
    const selector = caja(112, 250, 880, 990);
    expect(desplazamientoPopup(caja(150, 450), MAPA, [selector])).toEqual([
      0, 0,
    ]);
  });

  // El cruce se mira con el popup ya corrido: corrido hacia adentro, puede
  // quedar debajo de una tarjeta que antes no tocaba.
  it("mira los obstáculos con el popup ya corrido de costado", () => {
    const selector = caja(112, 250, 880, 990);
    expect(
      desplazamientoPopup(caja(150, 450, 900, 1100), MAPA, [selector]),
    ).toEqual([108, -108]);
  });

  // En un teléfono las tarjetas van arriba y abajo del mapa, no encima.
  it("ignora lo que no está sobre el mapa", () => {
    const fuera = caja(0, 90, 0, 1000);
    expect(desplazamientoPopup(caja(110, 400), MAPA, [fuera])).toEqual([0, 0]);
  });

  it("si no entra entero, deja a la vista el borde de arriba", () => {
    expect(desplazamientoPopup(caja(400, 1200), MAPA, [])).toEqual([0, 292]);
  });
});

describe("calendario de una estación", () => {
  it("fechaLocal: el día de Buenos Aires, no el de UTC", () => {
    // 01:30 UTC del 1/12 son las 22:30 del 30/11 en Buenos Aires.
    expect(fechaLocal(new Date("2026-12-01T01:30:00Z"))).toBe("2026-11-30");
    expect(fechaLocal(new Date("2026-12-01T03:00:00Z"))).toBe("2026-12-01");
  });

  it("inicioDelDia: las 00:00 de Buenos Aires son las 03:00 UTC", () => {
    expect(inicioDelDia("2026-11-30").toISOString()).toBe(
      "2026-11-30T03:00:00.000Z",
    );
  });

  it("sumarDias cruza meses y años", () => {
    expect(sumarDias("2026-11-30", 1)).toBe("2026-12-01");
    expect(sumarDias("2027-01-01", -1)).toBe("2026-12-31");
  });

  // Cinco filas enteras de lunes a domingo, y la última es la de hoy.
  it("inicioCalendario: el lunes de cuatro semanas antes de esta", () => {
    // 2026-12-01 es martes: su semana empieza el lunes 30/11.
    expect(inicioCalendario("2026-12-01")).toBe("2026-11-02");
    // Un lunes empieza su propia semana.
    expect(inicioCalendario("2026-11-30")).toBe("2026-11-02");
    // Un domingo es el último día de su semana.
    expect(inicioCalendario("2026-12-06")).toBe("2026-11-02");
    expect(SEMANAS_CALENDARIO).toBe(5);
  });

  it("diaCerrado: la EPA cierra a las 08:00 del día siguiente", () => {
    // 08:00 del 1/12 en Buenos Aires = 11:00 UTC.
    expect(
      diaCerrado("2026-11-30", "EPA", new Date("2026-12-01T10:59:00Z")),
    ).toBe(false);
    expect(
      diaCerrado("2026-11-30", "EPA", new Date("2026-12-01T11:00:00Z")),
    ).toBe(true);
  });

  it("diaCerrado: el europeo cierra a la 01:00 del día siguiente", () => {
    // 01:00 del 1/12 en Buenos Aires = 04:00 UTC.
    expect(
      diaCerrado("2026-11-30", "EEA", new Date("2026-12-01T03:59:00Z")),
    ).toBe(false);
    expect(
      diaCerrado("2026-11-30", "EEA", new Date("2026-12-01T04:00:00Z")),
    ).toBe(true);
  });

  describe("semanasCalendario", () => {
    // Martes 1/12 a las 09:00 de Buenos Aires: el 30/11 ya cerró en la EPA.
    const AHORA = new Date("2026-12-01T12:00:00Z");
    const dias = [
      { dia: "2026-11-02", categoria: 1 },
      { dia: "2026-11-30", categoria: 2 },
    ];
    const semanas = semanasCalendario(
      "2026-11-02",
      "2026-12-01",
      dias,
      "EPA",
      AHORA,
    );
    const celda = (fecha: string) =>
      semanas.flat().find((c) => c.fecha === fecha);

    it("cinco semanas de siete días, de lunes a domingo", () => {
      expect(semanas).toHaveLength(5);
      expect(semanas.every((s) => s.length === 7)).toBe(true);
      expect(semanas[0][0].fecha).toBe("2026-11-02");
      expect(semanas[4][6].fecha).toBe("2026-12-06");
    });

    it("cada fecha con su día de índice", () => {
      expect(celda("2026-11-02")).toMatchObject({
        estado: "con_indice",
        dia: { categoria: 1 },
      });
      expect(celda("2026-11-30")?.estado).toBe("con_indice");
    });

    // Un día cerrado sin fila en la vista no tuvo ningún contaminante válido.
    it("un día cerrado sin índice es 'sin índice'", () => {
      expect(celda("2026-11-15")).toMatchObject({
        estado: "sin_indice",
        dia: null,
      });
    });

    // Hoy todavía no cerró: no es lo mismo que no tener dato.
    it("hoy es 'pendiente', y lo que viene, 'futuro'", () => {
      expect(celda("2026-12-01")?.estado).toBe("pendiente");
      expect(celda("2026-12-02")?.estado).toBe("futuro");
      expect(celda("2026-12-06")?.estado).toBe("futuro");
    });

    it("con el europeo, el día anterior ya cerró a la 01:00", () => {
      const eea = semanasCalendario(
        "2026-11-02",
        "2026-12-01",
        [],
        "EEA",
        new Date("2026-12-01T05:00:00Z"),
      );
      expect(eea.flat().find((c) => c.fecha === "2026-11-30")?.estado).toBe(
        "sin_indice",
      );
    });
  });

  it("etiquetaDeDia y mesCorto", () => {
    expect(etiquetaDeDia("2026-11-26")).toBe("jue 26/11");
    expect(mesCorto("2026-12-01")).toBe("dic");
  });
});

describe("franjaLibre", () => {
  const MAPA = { top: 100, bottom: 800, left: 0, right: 1000 };

  it("sin tarjetas, el mapa menos el margen", () => {
    expect(franjaLibre({ left: 400, right: 700 }, MAPA, [])).toEqual({
      arriba: 108,
      abajo: 792,
    });
  });

  // El alto máximo del detalle sale de acá: con la tarjeta de la Ciudad
  // encima, el popup tiene menos lugar que el mapa entero.
  it("la achican las tarjetas que se cruzan con el popup", () => {
    const tarjeta = { top: 112, bottom: 200, left: 12, right: 800 };
    const leyenda = { top: 600, bottom: 790, left: 12, right: 450 };
    expect(
      franjaLibre({ left: 400, right: 700 }, MAPA, [tarjeta, leyenda]),
    ).toEqual({ arriba: 208, abajo: 592 });
  });

  it("no la achican las que quedan de costado", () => {
    const selector = { top: 112, bottom: 250, left: 880, right: 990 };
    expect(franjaLibre({ left: 400, right: 700 }, MAPA, [selector])).toEqual({
      arriba: 108,
      abajo: 792,
    });
  });
});
