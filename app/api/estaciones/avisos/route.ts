import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth-session";
import { fetchAvisos } from "@/lib/location/avisos-repository";

export const dynamic = "force-dynamic";

// Cuántos equipos de cada estación están en alarma o sin lectura, para el menú
// lateral (components/sidebar/sidebar-menu-sub.tsx).
export async function GET() {
  // El matcher de proxy.ts excluye /api, así que la sesión se verifica acá.
  if (!(await getSession())) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }
  try {
    return NextResponse.json(await fetchAvisos(), {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    console.error("Error leyendo los avisos de las estaciones", error);
    return NextResponse.json(
      { error: "No se pudieron leer los avisos" },
      { status: 500 },
    );
  }
}
