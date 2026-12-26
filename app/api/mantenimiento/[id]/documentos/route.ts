import type { NextRequest } from "next/server";
import { z } from "zod";
import { ArchivoPdfSchema } from "@/lib/inventario/cilindros/models";
import {
  idDeRuta,
  leerFormularioConPdf,
  noEncontrado,
  responderEscritura,
} from "@/lib/inventario/rutas";
import { MantenimientoIdSchema } from "@/lib/mantenimiento/models";
import { adjuntarDocumento } from "@/lib/mantenimiento/repository";

export const dynamic = "force-dynamic";

// POST /api/mantenimiento/:id/documentos — adjunta un PDF (el informe del
// service, el remito), abierto o cerrado. Formulario con `pdf`. Se descarga
// por /api/inventario/documentos/:id, como el certificado de un cilindro.
export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const id = await idDeRuta(context, MantenimientoIdSchema);
  if (id === null) return noEncontrado("Mantenimiento");
  return responderEscritura({
    cuerpo: () => leerFormularioConPdf(request),
    esquema: z.object({ pdf: ArchivoPdfSchema }),
    escribir: async ({ pdf }, usuario) => ({
      documento_id: await adjuntarDocumento(id, pdf, usuario),
    }),
    accion: "adjuntando un PDF a un mantenimiento",
  });
}
