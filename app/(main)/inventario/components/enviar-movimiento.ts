import { withBasePath } from "@/lib/base-path";

/**
 * Registra un movimiento (POST /api/inventario/movimientos) y devuelve su id.
 * Si la base lo rechaza, el error trae su mensaje, para mostrarlo tal cual.
 */
export async function enviarMovimiento(
  pedido: Record<string, unknown>,
): Promise<number> {
  const res = await fetch(withBasePath("/api/inventario/movimientos"), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(pedido),
  });
  const cuerpo = await res.json().catch(() => null);
  if (!res.ok) throw new Error(cuerpo?.error ?? "Error al registrar");
  return cuerpo.movimiento_id;
}
