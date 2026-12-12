import { describe, expect, it } from "vitest";
import { etiquetaSegmento } from "@/components/app-breadcrumb";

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

  it("la ficha de un equipo del inventario dice qué equipo es", () => {
    expect(etiquetaSegmento("12", "equipos")).toBe("Equipo 12");
    expect(etiquetaSegmento("12", "otra")).toBe("12");
  });

  it("la de un cilindro o un repuesto dice «Ficha»: el id no es su número", () => {
    expect(etiquetaSegmento("3", "cilindros")).toBe("Ficha");
    expect(etiquetaSegmento("7", "repuestos")).toBe("Ficha");
  });
});
