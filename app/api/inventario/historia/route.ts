import { type NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/auth-session";
import { extractQueryParams } from "@/lib/datos/utils";
import { ListarMovimientosSchema } from "@/lib/inventario/models";
import { historiaDeEquipo } from "@/lib/inventario/repository";

export const dynamic = "force-dynamic";

// GET /api/inventario/historia?instrument_id=
// Por qué sitios pasó un equipo y en qué estados estuvo (V23): lo que muestra
// su ficha. Lo ve cualquiera con sesión, como el resto del inventario.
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
    return NextResponse.json(await historiaDeEquipo(parsed.data.instrument_id));
  } catch (error) {
    console.error("Error leyendo la historia de un equipo:", error);
    return NextResponse.json(
      { error: "Error interno al leer la historia del equipo" },
      { status: 500 },
    );
  }
}
