import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getSession } from "@/lib/auth-session";
import { leerDocumento } from "@/lib/inventario/cilindros/repository";

export const dynamic = "force-dynamic";

const DocumentoIdSchema = z.coerce.number().int().positive();

// GET /api/inventario/documentos/:id — un PDF guardado en airedb (data V30: el
// certificado de un cilindro). Lo ve cualquiera con sesión. Se abre en el
// navegador (inline), con el nombre con que se subió.
export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  if (!(await getSession())) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }
  const id = DocumentoIdSchema.safeParse((await context.params).id);
  if (!id.success) {
    return NextResponse.json(
      { error: "Documento inexistente" },
      { status: 404 },
    );
  }
  try {
    const documento = await leerDocumento(id.data);
    if (!documento) {
      return NextResponse.json(
        { error: "Documento inexistente" },
        { status: 404 },
      );
    }
    return new NextResponse(new Uint8Array(documento.contenido), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `inline; filename*=UTF-8''${encodeURIComponent(documento.nombre)}`,
        "Cache-Control": "private, max-age=3600",
        // El PDF lo subió un usuario y se abre inline en el origen del portal.
        // /api queda fuera del matcher de proxy.ts, así que sin esto la
        // respuesta no lleva CSP: `sandbox` lo abre en un origen opaco, sin
        // scripts ni acceso a la sesión, y CORP impide que otro sitio lo
        // incruste. El visor de PDF de Chrome lo dibuja igual (BAIRE-166).
        "Content-Security-Policy": "default-src 'none'; sandbox",
        "Cross-Origin-Resource-Policy": "same-origin",
      },
    });
  } catch (error) {
    console.error("Error leyendo un documento del inventario:", error);
    return NextResponse.json(
      { error: "Error interno leyendo el documento" },
      { status: 500 },
    );
  }
}
