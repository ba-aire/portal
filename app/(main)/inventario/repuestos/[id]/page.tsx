import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { RepuestoIdSchema } from "@/lib/inventario/repuestos/models";
import { pestanaRepuesto } from "@/lib/inventario/titulos";
import { contextoInventario } from "../../contexto";
import { nombreRepuesto } from "../../nombres";
import FichaRepuesto from "../components/ficha-repuesto";

type Props = { params: Promise<{ id: string }> };

// La pestaña lleva el nombre de lo que muestra la ficha: con varias abiertas,
// «Ficha del …» en todas no las distinguía.
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const id = RepuestoIdSchema.safeParse((await params).id);
  return {
    title: pestanaRepuesto(id.success ? await nombreRepuesto(id.data) : null),
    description: "Datos, stock por ubicación y libro de un repuesto",
  };
}

export const dynamic = "force-dynamic";

export default async function FichaRepuestoPage({ params }: Props) {
  const id = RepuestoIdSchema.safeParse((await params).id);
  if (!id.success) notFound();
  return (
    <FichaRepuesto
      id={id.data}
      nombre={await nombreRepuesto(id.data)}
      {...(await contextoInventario())}
    />
  );
}
