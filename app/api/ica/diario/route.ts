import { type NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/auth-session";
import { EstacionEnum } from "@/lib/estaciones";
import { IndiceEnum } from "@/lib/ica/models";
import { getIcaDiario } from "@/lib/ica/service";

export const dynamic = "force-dynamic";

// GET /api/ica/diario?indice=EPA|EEA&estacion=centenario
// El índice diario de una estación para el calendario de su popup: las últimas
// cinco semanas, de gold.v_ica_diario.
export async function GET(request: NextRequest) {
  // El matcher de proxy.ts excluye /api, así que la sesión se verifica acá.
  if (!(await getSession())) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  const params = request.nextUrl.searchParams;
  // Sin defaults: el calendario pide siempre el índice en pantalla y una
  // estación del mapa. Lo que no existe es un 400 y no llega a la base.
  const indice = IndiceEnum.safeParse(params.get("indice"));
  if (!indice.success) {
    return NextResponse.json(
      { error: "Índice inválido: se espera EPA o EEA" },
      { status: 400 },
    );
  }
  const estacion = EstacionEnum.safeParse(params.get("estacion"));
  if (!estacion.success) {
    return NextResponse.json({ error: "Estación inválida" }, { status: 400 });
  }

  try {
    return NextResponse.json(await getIcaDiario(indice.data, estacion.data));
  } catch (error) {
    // Completo en el log del servidor; al cliente, un mensaje genérico.
    console.error("Error fetching ICA diario:", error);
    return NextResponse.json(
      { error: "Error interno al obtener el índice diario" },
      { status: 500 },
    );
  }
}
