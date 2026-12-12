import { NextResponse } from "next/server";
import type { z } from "zod";
import { getSession } from "@/lib/auth-session";
import { rechazoDePermiso } from "@/lib/revision/permiso";
import { InventarioRechazado, traducirError } from "./service";

// Lo que comparten las rutas de los cilindros, los proveedores y los repuestos
// (data V30 y V31), con la misma regla que las de los equipos: leer pide
// sesión; escribir, un EDITOR o ADMIN vigente, re-chequeado contra la base
// `portal`. El pedido se valida antes de tocar airedb; lo que la base rechaza
// es un 400 con su mensaje, y cualquier otra falla un 500 genérico.

export const PROHIBIDO =
  "Solo un editor o un administrador puede editar el inventario";

/** Un pedido que no se puede leer, con el motivo para mostrar. */
export class PedidoIlegible extends Error {}

const noAutorizado = () =>
  NextResponse.json({ error: "No autorizado" }, { status: 401 });

/**
 * Un GET: con sesión, el resultado de `leer` como JSON. Si `leer` lanza
 * PedidoIlegible (un parámetro que falta), es un 400 con su mensaje.
 */
export async function responderLectura(
  leer: () => Promise<unknown>,
  /** Para el log y el 500: «listando los cilindros». */
  accion: string,
): Promise<NextResponse> {
  // El matcher de proxy.ts excluye /api, así que la sesión se verifica acá.
  if (!(await getSession())) return noAutorizado();
  try {
    return NextResponse.json(await leer());
  } catch (error) {
    if (error instanceof PedidoIlegible) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    console.error(`Error ${accion}:`, error);
    return NextResponse.json(
      { error: `Error interno ${accion}` },
      { status: 500 },
    );
  }
}

/**
 * Una escritura: sesión, permiso, el pedido validado con `esquema` y la
 * llamada a la base. `cuerpo` lee el pedido (JSON o un formulario con un
 * archivo); null es un pedido ilegible. Quién registra lo pone la sesión, no
 * el cuerpo.
 */
export async function responderEscritura<E extends z.ZodType>({
  cuerpo,
  esquema,
  escribir,
  accion,
  status = 201,
}: {
  cuerpo: () => Promise<unknown>;
  esquema: E;
  escribir: (pedido: z.infer<E>, usuario: string) => Promise<unknown>;
  accion: string;
  status?: number;
}): Promise<NextResponse> {
  const sesion = await getSession();
  if (!sesion) return noAutorizado();
  const rechazo = await rechazoDePermiso(sesion, PROHIBIDO);
  if (rechazo) return rechazo;

  let datos: unknown;
  try {
    datos = await cuerpo();
  } catch (error) {
    const mensaje =
      error instanceof PedidoIlegible ? error.message : "Pedido inválido";
    return NextResponse.json({ error: mensaje }, { status: 400 });
  }
  const parsed = esquema.safeParse(datos);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0].message },
      { status: 400 },
    );
  }

  try {
    const resultado = await escribir(parsed.data, sesion.email);
    return NextResponse.json(resultado ?? { ok: true }, { status });
  } catch (error) {
    const traducido = traducirError(error);
    if (traducido instanceof InventarioRechazado) {
      return NextResponse.json({ error: traducido.message }, { status: 400 });
    }
    console.error(`Error ${accion}:`, error);
    return NextResponse.json(
      { error: `Error interno ${accion}` },
      { status: 500 },
    );
  }
}

/** Un id de la ruta (`/cilindros/12`), o null si no es un entero positivo. */
export async function idDeRuta(
  context: { params: Promise<{ id: string }> },
  esquema: z.ZodType<number>,
): Promise<number | null> {
  const id = esquema.safeParse((await context.params).id);
  return id.success ? id.data : null;
}

export const noEncontrado = (que: string) =>
  NextResponse.json({ error: `${que} inexistente` }, { status: 404 });

/** El tope de un formulario con PDF: los 10 MB del archivo y algo de margen. */
const MAX_FORMULARIO_BYTES = 11 * 1024 * 1024;

/**
 * Lee un formulario multipart con un campo `datos` (JSON) y, opcional, un
 * archivo `pdf`. Devuelve los datos con el archivo como `{ nombre, contenido }`
 * en `pdf`, o null si no viene. Un pedido de más de 11 MB se rechaza sin leerlo.
 */
export async function leerFormularioConPdf(
  request: Request,
): Promise<Record<string, unknown>> {
  const largo = Number(request.headers.get("content-length") ?? 0);
  if (largo > MAX_FORMULARIO_BYTES) {
    throw new PedidoIlegible("El PDF pesa más de 10 MB");
  }
  const form = await request.formData();
  const datos = JSON.parse(String(form.get("datos") ?? "{}"));
  const archivo = form.get("pdf");
  const pdf =
    archivo instanceof File
      ? {
          nombre: archivo.name,
          contenido: new Uint8Array(await archivo.arrayBuffer()),
        }
      : null;
  return { ...datos, pdf };
}
