import { Package } from "lucide-react";
import type { Metadata } from "next";
import { verifySession } from "@/lib/auth-session";
import { ROLES_QUE_REVISAN } from "@/lib/revision/service";
import MarcoInventario from "../components/marco";
import VistaSinRegistros from "../components/vista-sin-registros";

export const metadata: Metadata = {
  title: "BA Aire - Repuestos",
  description: "El stock de repuestos del inventario",
};

// Los repuestos son stock por lugar, no equipos (ADR 0019 de infra).
// Todavía no hay tablas en airedb (data BAIRE-114; esta vista, BAIRE-115).
export default async function RepuestosPage() {
  const { data } = await verifySession();
  return (
    <MarcoInventario
      titulo="Repuestos"
      puedeEditar={ROLES_QUE_REVISAN.includes(data.role)}
      pendiente="Todavía no se registran repuestos"
      descripcion="El catálogo de repuestos y cuántos hay en cada lugar."
    >
      <VistaSinRegistros
        icono={Package}
        titulo="Todavía no se registra el stock de repuestos"
      >
        Esta vista va a listar el catálogo de repuestos, con su número de parte
        y los modelos en los que sirven, y cuántos hay de cada uno en el
        depósito, el laboratorio y cada cabina.
      </VistaSinRegistros>
    </MarcoInventario>
  );
}
