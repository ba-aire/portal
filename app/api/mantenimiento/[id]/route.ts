import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth-session";
import { idDeRuta, noEncontrado } from "@/lib/inventario/rutas";
import { MantenimientoIdSchema } from "@/lib/mantenimiento/models";
import { leerMantenimiento } from "@/lib/mantenimiento/repository";

export const dynamic = "force-dynamic";

// GET /api/mantenimiento/:id — un mantenimiento con sus asientos (cierres,
// reaperturas, anulación). Lo ve cualquiera con sesión.
export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  if (!(await getSession())) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }
  const id = await idDeRuta(context, MantenimientoIdSchema);
  if (id === null) return noEncontrado("Mantenimiento");
  try {
    const mantenimiento = await leerMantenimiento(id);
    return mantenimiento
      ? NextResponse.json(mantenimiento)
      : noEncontrado("Mantenimiento");
  } catch (error) {
    console.error("Error leyendo un mantenimiento:", error);
    return NextResponse.json(
      { error: "Error interno leyendo un mantenimiento" },
      { status: 500 },
    );
  }
}
