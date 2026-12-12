import { Cylinder } from "lucide-react";
import type { Metadata } from "next";
import { verifySession } from "@/lib/auth-session";
import { ROLES_QUE_REVISAN } from "@/lib/revision/service";
import MarcoInventario from "../components/marco";
import VistaSinRegistros from "../components/vista-sin-registros";

export const metadata: Metadata = {
  title: "BA Aire - Cilindros",
  description: "Los cilindros de gas patrón del inventario",
};

// Los cilindros no son equipos (ADR 0019 de infra): tienen su propia vista.
// Todavía no hay tablas en airedb (data BAIRE-108; esta vista, BAIRE-109).
export default async function CilindrosPage() {
  const { data } = await verifySession();
  return (
    <MarcoInventario
      titulo="Cilindros"
      puedeEditar={ROLES_QUE_REVISAN.includes(data.role)}
      pendiente="Todavía no se registran cilindros"
      descripcion="Los cilindros de gas patrón: su certificado, dónde está cada uno y cuáles están conectados."
    >
      <VistaSinRegistros
        icono={Cylinder}
        titulo="Todavía no se registran cilindros"
      >
        Esta vista va a listar los cilindros de gas patrón: el gas y la
        concentración de su certificado, el vencimiento, dónde está cada uno
        (una cabina, el depósito o el laboratorio) y cuáles están conectados.
      </VistaSinRegistros>
    </MarcoInventario>
  );
}
