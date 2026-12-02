import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth-session";
import { fetchHistoria } from "@/lib/location/historia-repository";
import { LocationEnum } from "@/lib/location/models";

export const dynamic = "force-dynamic";

// La última hora (minuto a minuto) y las últimas 24 horas de una estación, para
// las curvas y la barra de estados de /estaciones. La página la pide una vez
// por minuto: los valores en vivo siguen llegando por SSE (../route.ts).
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
    return NextResponse.json(await fetchHistoria(parsed.data), {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    console.error("Error leyendo la historia de", parsed.data, error);
    return NextResponse.json(
      { error: "No se pudo leer la historia" },
      { status: 500 },
    );
  }
}
