import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth-session";
import { fetchDias } from "@/lib/location/dias-repository";
import { LocationEnum } from "@/lib/location/models";

export const dynamic = "force-dynamic";

// Los últimos 14 días cerrados de una estación y los límites de las normas, para
// el gráfico diario de /estaciones. Cambian una vez por día: la página los pide
// cada 10 minutos.
export async function GET(
  _request: Request,
  context: { params: Promise<{ location: string }> },
) {
  // El matcher de proxy.ts excluye /api, así que la sesión se verifica acá.
  if (!(await getSession())) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }
  const { location: raw } = await context.params;
  const parsed = LocationEnum.safeParse(raw);
  if (!parsed.success) {
    return NextResponse.json({ error: "Estación inválida" }, { status: 404 });
  }
  try {
    return NextResponse.json(await fetchDias(parsed.data), {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    console.error("Error leyendo los días de", parsed.data, error);
    return NextResponse.json(
      { error: "No se pudieron leer los días" },
      { status: 500 },
    );
  }
}
