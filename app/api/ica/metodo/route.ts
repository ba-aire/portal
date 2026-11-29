import { type NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/auth-session";
import { IndiceEnum } from "@/lib/ica/models";
import { getMetodo } from "@/lib/ica/service";

export const dynamic = "force-dynamic";

// GET /api/ica/metodo?indice=EPA|EEA
// Lo que muestra el modal "Cómo se calcula": las categorías, la tabla de cortes
// vigente y, en el europeo, la conversión de ppb a µg/m³. Todo de las tablas
// del schema `indice` de airedb, las mismas con las que data calcula.
export async function GET(request: NextRequest) {
  // El matcher de proxy.ts excluye /api, así que la sesión se verifica acá.
  if (!(await getSession())) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  // Sin default: el modal siempre pide el índice que está en pantalla, y uno
  // que no existe es un error del cliente, no un pedido del de referencia.
  const parsed = IndiceEnum.safeParse(
    request.nextUrl.searchParams.get("indice"),
  );
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Índice inválido: se espera EPA o EEA" },
      { status: 400 },
    );
  }

  try {
    return NextResponse.json(await getMetodo(parsed.data));
  } catch (error) {
    // Completo en el log del servidor; al cliente, un mensaje genérico.
    console.error("Error fetching ICA metodo:", error);
    return NextResponse.json(
      { error: "Error interno al obtener el método del índice" },
      { status: 500 },
    );
  }
}
