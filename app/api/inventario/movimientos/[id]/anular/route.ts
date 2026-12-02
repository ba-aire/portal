import { type NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/auth-session";
import { AnularSchema, MovimientoIdSchema } from "@/lib/inventario/models";
import { anularMovimiento } from "@/lib/inventario/repository";
import { InventarioRechazado, traducirError } from "@/lib/inventario/service";
import { rechazoDePermiso } from "@/lib/revision/permiso";

export const dynamic = "force-dynamic";

// POST /api/inventario/movimientos/:id/anular — deja sin efecto el ÚLTIMO
// movimiento vigente de un aparato (la base rechaza cualquier otro). No borra:
// el log es append-only y la anulación es otra fila, con su motivo.
export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const sesion = await getSession();
  if (!sesion) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }
  const rechazo = await rechazoDePermiso(
    sesion,
    "Solo un editor o un administrador puede editar el inventario",
  );
  if (rechazo) return rechazo;

  const id = MovimientoIdSchema.safeParse((await context.params).id);
  if (!id.success) {
    return NextResponse.json(
      { error: "Movimiento inexistente" },
      { status: 404 },
    );
  }
  const parsed = AnularSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0].message },
      { status: 400 },
    );
  }

  try {
    const movimiento_id = await anularMovimiento(
      id.data,
      parsed.data.motivo,
      sesion.email,
    );
    return NextResponse.json({ movimiento_id }, { status: 201 });
  } catch (error) {
    const traducido = traducirError(error);
    if (traducido instanceof InventarioRechazado) {
      return NextResponse.json({ error: traducido.message }, { status: 400 });
    }
    console.error("Error anulando un movimiento del inventario:", error);
    return NextResponse.json(
      { error: "Error interno al anular el movimiento" },
      { status: 500 },
    );
  }
}
