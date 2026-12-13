import { describe, expect, it } from "vitest";
import { etiquetaSegmento, partesDeMigas } from "@/components/app-breadcrumb";

describe("etiquetaSegmento", () => {
  it("las estaciones van con su nombre, no con el código de airedb", () => {
    expect(etiquetaSegmento("catalinas")).toBe("La Boca");
    expect(etiquetaSegmento("cordoba")).toBe("Córdoba");
    expect(etiquetaSegmento("cifa")).toBe("CIFA");
  });

  it("las etiquetas fijas y el resto con mayúscula inicial", () => {
    expect(etiquetaSegmento("ica")).toBe("ICA");
    expect(etiquetaSegmento("validacion")).toBe("Validación");
    expect(etiquetaSegmento("cargas")).toBe("Carga manual");
    expect(etiquetaSegmento("contaminante")).toBe("Explorador");
    expect(etiquetaSegmento("descargas")).toBe("Descargas");
    expect(etiquetaSegmento("estaciones")).toBe("Estaciones");
    expect(etiquetaSegmento("reporte-mensual")).toBe("Reporte Mensual");
  });

  it("la ficha de un equipo, cilindro o repuesto dice «Ficha»: el id no es su número", () => {
    expect(etiquetaSegmento("12", "equipos")).toBe("Ficha");
    expect(etiquetaSegmento("12", "otra")).toBe("12");
    expect(etiquetaSegmento("3", "cilindros")).toBe("Ficha");
    expect(etiquetaSegmento("7", "repuestos")).toBe("Ficha");
  });
});

describe("partesDeMigas", () => {
  it("Carga manual, Validación y Descargas cuelgan de «Datos», como en el menú", () => {
    expect(partesDeMigas(["cargas"])).toEqual(["datos", "cargas"]);
    expect(partesDeMigas(["validacion"])).toEqual(["datos", "validacion"]);
    expect(partesDeMigas(["descargas"])).toEqual(["datos", "descargas"]);
    expect(partesDeMigas(["datos", "contaminante"])).toEqual([
      "datos",
      "contaminante",
    ]);
    expect(partesDeMigas(["inventario", "equipos"])).toEqual([
      "inventario",
      "equipos",
    ]);
  });
});
