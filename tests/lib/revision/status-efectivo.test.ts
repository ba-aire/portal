import { describe, expect, it } from "vitest";
import { statusEfectivoSql } from "@/lib/revision/status-efectivo";

// La regla es una copia de la horaria de data (V18, V24). Lo que se prueba es
// el ORDEN de las ramas del CASE, que es la regla: la primera que cumple gana.
const sql = statusEfectivoSql({
  status: "m.status",
  station_id: "m.station_id",
  parameter_code: "m.parameter_code",
  measurement: "p.measurement",
  publicado: "m.publicado",
});
const compacto = sql.replace(/\s+/g, " ");

describe("statusEfectivoSql", () => {
  it("invalidar va primero: le gana a reincorporar alarmas", () => {
    const i = compacto.indexOf("THEN 'invalidado'");
    const r = compacto.indexOf("= 'alarm' AND EXISTS");
    expect(i).toBeGreaterThan(-1);
    expect(r).toBeGreaterThan(i);
    expect(compacto).toContain(
      "WHEN m.status IN ('ok', 'alarm') AND EXISTS ( SELECT 1 FROM revision.v_vigente v WHERE v.accion IN ('invalidar')",
    );
  });

  it("el mantenimiento solo se reincorpora sin una invalidacion vigente", () => {
    expect(compacto).toMatch(
      /WHEN m\.status = 'service' AND EXISTS \(.*v\.accion IN \('reincorporar_mantenimiento'\).*\) AND NOT EXISTS \(.*v\.accion IN \('invalidar'\).*\) THEN 'reincorporado'/,
    );
  });

  it("la calibracion no aparece en ninguna rama", () => {
    expect(compacto).not.toMatch(/'zero'|'span'/);
    expect(compacto).toMatch(/ELSE m\.status END$/);
  });

  it("usa las columnas que le pasan, para buscar la revision por el instante publicado", () => {
    expect(compacto).toContain("v.periodo @> m.publicado");
    expect(compacto).toContain("v.measurement = p.measurement");
  });
});
