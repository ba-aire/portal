import { type NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/auth-session";
import { extractQueryParams } from "@/lib/datos/utils";
import {
  ListarMovimientosSchema,
  MovimientoSchema,
} from "@/lib/inventario/models";
import {
  listarMovimientos,
  registrarMovimiento,
} from "@/lib/inventario/repository";
import { InventarioRechazado, traducirError } from "@/lib/inventario/service";
import { rechazoDePermiso } from "@/lib/revision/permiso";

export const dynamic = "force-dynamic";

// GET /api/inventario/movimientos?instrument_id=
// El log de UN equipo, del más nuevo al más viejo: lo que muestra su ficha. Lo ve
// cualquiera con sesión. El log completo no se lista.
export async function GET(request: NextRequest) {
  if (!(await getSession())) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }
  const parsed = ListarMovimientosSchema.safeParse(extractQueryParams(request));
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0].message },
      { status: 400 },
    );
  }
  try {
    return NextResponse.json(await listarMovimientos(parsed.data));
  } catch (error) {
    console.error("Error listando los movimientos del inventario:", error);
    return NextResponse.json(
      { error: "Error interno al listar los movimientos" },
      { status: 500 },
    );
  }
}

// POST /api/inventario/movimientos — cambia el estado de un aparato que ya está
// dado de alta (data V32: lo mueve de sitio o de puesto, con recambio si hace
// falta), o lo da de baja. Mismo permiso que el alta.
export async function POST(request: NextRequest) {
  const sesion = await getSession();
  if (!sesion) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }
  const rechazo = await rechazoDePermiso(
    sesion,
    "Solo un editor o un administrador puede editar el inventario",
  );
  if (rechazo) return rechazo;

  const parsed = MovimientoSchema.safeParse(
    await request.json().catch(() => null),
  );
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0].message },
      { status: 400 },
    );
  }

  try {
    const movimiento_id = await registrarMovimiento(parsed.data, sesion.email);
    return NextResponse.json({ movimiento_id }, { status: 201 });
  } catch (error) {
    const traducido = traducirError(error);
    if (traducido instanceof InventarioRechazado) {
      return NextResponse.json({ error: traducido.message }, { status: 400 });
    }
    console.error("Error registrando un movimiento del inventario:", error);
    return NextResponse.json(
      { error: "Error interno al registrar el movimiento" },
      { status: 500 },
    );
  }
}
