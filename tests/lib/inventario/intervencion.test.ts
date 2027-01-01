import { describe, expect, it } from "vitest";
import {
  noVaJunto,
  queSeRegistra,
  textoRegistro,
} from "@/lib/inventario/intervencion";

describe("queSeRegistra", () => {
  it.each([
    // Sin cambiar el equipo: el mantenimiento donde está, o su cierre.
    ["verificacion", false, "", "mantenimiento"],
    ["cierre", false, "", "cierre"],
    // Con el cambio.
    ["correctivo", true, "en_mantenimiento", "salida"],
    ["correctivo", true, "midiendo", "hecho"],
    ["correctivo", true, "fuera_de_servicio", "hecho"],
    ["cierre", true, "midiendo", "vuelta"],
    ["ninguno", true, "midiendo", "movimiento"],
    // Falta elegir.
    ["", true, "midiendo", null],
    ["ninguno", false, "", null],
  ] as const)("%s, cambia %s, a «%s»: %s", (eleccion, cambia, estado, que) => {
    expect(queSeRegistra(eleccion, cambia, estado)).toBe(que);
  });
});

describe("noVaJunto", () => {
  const base = {
    eleccion: "correctivo",
    cambia: true,
    estado: "en_mantenimiento",
    abiertoId: null,
    instantaneo: false,
  } as const;
  it("una salida abre su mantenimiento, si no hay uno abierto", () => {
    expect(noVaJunto(base)).toBeNull();
    expect(noVaJunto({ ...base, abiertoId: 33 })).toContain("#33");
    expect(noVaJunto({ ...base, abiertoId: 33, eleccion: "cierre" })).toContain(
      "«Ninguno»",
    );
    expect(
      noVaJunto({ ...base, abiertoId: 33, eleccion: "ninguno" }),
    ).toBeNull();
  });
  it("una configuración no abre una salida, pero sí cambia el estado", () => {
    const c = {
      ...base,
      eleccion: "configuracion",
      instantaneo: true,
    } as const;
    expect(noVaJunto(c)).toContain("instante");
    expect(noVaJunto({ ...c, estado: "en_prueba" })).toBeNull();
    expect(noVaJunto({ ...c, cambia: false })).toBeNull();
  });
});

describe("textoRegistro", () => {
  const base = {
    registro: "mantenimiento",
    tipo: "Verificación",
    terminado: true,
    abiertoId: null,
    estado: "",
    lugar: "",
  } as const;
  it("dice el mantenimiento y el cambio", () => {
    expect(textoRegistro(base)).toBe("Se registra: verificación.");
    expect(textoRegistro({ ...base, terminado: false })).toBe(
      "Se registra: verificación, que queda abierto.",
    );
    expect(
      textoRegistro({
        ...base,
        registro: "vuelta",
        tipo: "",
        abiertoId: 33,
        estado: "Midiendo",
        lugar: "La Boca",
      }),
    ).toBe(
      "Se registra: cierre del mantenimiento #33; pase a «Midiendo» en La Boca.",
    );
  });
  it("sin nada elegido no dice nada", () => {
    expect(textoRegistro({ ...base, registro: null })).toBeNull();
    expect(
      textoRegistro({ ...base, registro: "movimiento", tipo: "" }),
    ).toBeNull();
  });
});
