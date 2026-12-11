import { type NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/auth-session";
import { AltaSchema } from "@/lib/inventario/models";
import { darDeAlta, listarInstrumentos } from "@/lib/inventario/repository";
import { InventarioRechazado, traducirError } from "@/lib/inventario/service";
import { rechazoDePermiso } from "@/lib/revision/permiso";

export const dynamic = "force-dynamic";

const PROHIBIDO =
  "Solo un editor o un administrador puede editar el inventario";

// GET /api/inventario/instrumentos — todos los aparatos y dónde están hoy. Lo ve
// cualquiera con sesión: qué aparato midió es parte de leer los datos.
export async function GET() {
  // El matcher de proxy.ts excluye /api, así que la sesión se verifica acá.
  if (!(await getSession())) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }
  try {
    return NextResponse.json(await listarInstrumentos());
  } catch (error) {
    console.error("Error listando el inventario:", error);
    return NextResponse.json(
      { error: "Error interno al listar el inventario" },
      { status: 500 },
    );
  }
}

// POST /api/inventario/instrumentos — da de alta un aparato y, si el pedido lo
// trae, lo instala en el mismo instante (una transacción). EDITOR o ADMIN
// vigente, re-chequeado contra la base `portal`. Quién registra lo pone la
// sesión, no el cuerpo.
export async function POST(request: NextRequest) {
  const sesion = await getSession();
  if (!sesion) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }
  const rechazo = await rechazoDePermiso(sesion, PROHIBIDO);
  if (rechazo) return rechazo;

  const parsed = AltaSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0].message },
      { status: 400 },
    );
  }

  try {
    const instrument_id = await darDeAlta(parsed.data, sesion.email);
    return NextResponse.json({ instrument_id }, { status: 201 });
  } catch (error) {
    const traducido = traducirError(error);
    if (traducido instanceof InventarioRechazado) {
      return NextResponse.json({ error: traducido.message }, { status: 400 });
    }
    console.error("Error dando de alta un instrumento:", error);
    return NextResponse.json(
      { error: "Error interno al dar de alta el instrumento" },
      { status: 500 },
    );
  }
}
