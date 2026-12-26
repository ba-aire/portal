import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CilindroIdSchema } from "@/lib/inventario/cilindros/models";
import { pestanaCilindro } from "@/lib/inventario/titulos";
import { contextoInventario } from "../../contexto";
import { nombreCilindro } from "../../nombres";
import FichaCilindro from "../components/ficha-cilindro";

type Props = { params: Promise<{ id: string }> };

// La pestaña lleva el nombre de lo que muestra la ficha: con varias abiertas,
// «Ficha del …» en todas no las distinguía.
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const id = CilindroIdSchema.safeParse((await params).id);
  return {
    title: pestanaCilindro(id.success ? await nombreCilindro(id.data) : null),
    description:
      "Certificado, ubicación e historia de un cilindro de gas patrón",
  };
}

export const dynamic = "force-dynamic";

export default async function FichaCilindroPage({ params }: Props) {
  const id = CilindroIdSchema.safeParse((await params).id);
  if (!id.success) notFound();
  return (
    <FichaCilindro
      id={id.data}
      nombre={await nombreCilindro(id.data)}
      {...(await contextoInventario())}
    />
  );
}
