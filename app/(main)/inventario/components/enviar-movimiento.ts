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

/**
 * Una escritura del inventario: JSON, o un formulario (con un PDF). Devuelve
 * el cuerpo de la respuesta; si la base la rechaza, el error trae su mensaje.
 */
export async function enviar<T = Record<string, unknown>>(
  url: string,
  cuerpo: Record<string, unknown> | FormData,
  method: "POST" | "PUT" = "POST",
): Promise<T> {
  const res = await fetch(withBasePath(url), {
    method,
    ...(cuerpo instanceof FormData
      ? { body: cuerpo }
      : {
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(cuerpo),
        }),
  });
  const respuesta = await res.json().catch(() => null);
  if (!res.ok) throw new Error(respuesta?.error ?? "Error al registrar");
  return respuesta as T;
}

/** Un formulario con los datos en JSON y, si hay, el PDF. */
export function formularioConPdf(
  datos: Record<string, unknown>,
  pdf: File | null,
): FormData {
  const form = new FormData();
  form.set("datos", JSON.stringify(datos));
  if (pdf) form.set("pdf", pdf);
  return form;
}
