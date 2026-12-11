import { describe, expect, it } from "vitest";
import { InventarioRechazado, traducirError } from "@/lib/inventario/service";

const pg = (code: string, message = "", constraint?: string) =>
  Object.assign(new Error(message), { code, constraint });

describe("traducirError", () => {
  it("muestra el mensaje propio de la función, con mayúscula", () => {
    const r = traducirError(
      pg(
        "22023",
        "el instante 2026-12-03 10:00:00-03 es futuro: se registra lo que ya paso",
      ),
    );
    expect(r).toBeInstanceOf(InventarioRechazado);
    expect((r as Error).message).toMatch(/^El instante/);
  });

  it("la cabina ocupada (23P01) dice con qué aparato", () => {
    const r = traducirError(
      pg(
        "23P01",
        "cifa ya tiene o3 con el aparato 9 (serie 16-1099) desde ...: retirarlo o mudarlo antes",
      ),
    );
    expect(r).toBeInstanceOf(InventarioRechazado);
    expect((r as Error).message).toContain("16-1099");
  });

  it("cambia la función sugerida por el botón de la pantalla", () => {
    const r = traducirError(
      pg(
        "22023",
        "el aparato 3 ya esta instalado en cifa: para cambiarlo de cabina, inventario.mudar",
      ),
    );
    expect((r as Error).message).toContain("«Mudar»");
    expect((r as Error).message).not.toContain("inventario.");
  });

  it("serie repetida o anulación repetida (23505) son rechazos", () => {
    expect(
      traducirError(pg("23505", "el movimiento 4 ya esta anulado")),
    ).toBeInstanceOf(InventarioRechazado);
  });

  it("traduce las CHECK por nombre", () => {
    const r = traducirError(pg("23514", "x", "movimiento_motivo_ck"));
    expect((r as Error).message).toBe(
      "El motivo necesita al menos 10 caracteres",
    );
  });

  it("deja pasar lo demás: es un 500", () => {
    const e = pg("42501", "permission denied");
    expect(traducirError(e)).toBe(e);
    const red = new Error("ECONNREFUSED");
    expect(traducirError(red)).toBe(red);
  });
});
