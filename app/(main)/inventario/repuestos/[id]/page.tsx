import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { RepuestoIdSchema } from "@/lib/inventario/repuestos/models";
import { contextoInventario } from "../../contexto";
import FichaRepuesto from "../components/ficha-repuesto";

export const metadata: Metadata = {
  title: "BA Aire - Ficha del repuesto",
  description: "Datos, stock por ubicación y libro de un repuesto",
};

export const dynamic = "force-dynamic";

export default async function FichaRepuestoPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const id = RepuestoIdSchema.safeParse((await params).id);
  if (!id.success) notFound();
  return <FichaRepuesto id={id.data} {...(await contextoInventario())} />;
}
