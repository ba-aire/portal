import type { NextRequest } from "next/server";
import {
  CertificadoSchema,
  CilindroIdSchema,
} from "@/lib/inventario/cilindros/models";
import { adjuntarCertificado } from "@/lib/inventario/cilindros/repository";
import {
  idDeRuta,
  leerFormularioConPdf,
  noEncontrado,
  responderEscritura,
} from "@/lib/inventario/rutas";

export const dynamic = "force-dynamic";

// POST /api/inventario/cilindros/:id/certificado — adjunta el PDF del
// certificado de un cilindro (formulario: `datos` con el motivo, y `pdf`). Si
// ya tenía uno, el nuevo pasa a ser el vigente; el anterior queda guardado.
export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const id = await idDeRuta(context, CilindroIdSchema);
  if (id === null) return noEncontrado("Cilindro");
  return responderEscritura({
    cuerpo: () => leerFormularioConPdf(request),
    esquema: CertificadoSchema,
    escribir: async ({ pdf, motivo }, usuario) => {
      await adjuntarCertificado(id, pdf, motivo, usuario);
    },
    accion: "adjuntando el certificado de un cilindro",
  });
}
