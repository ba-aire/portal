import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CilindroIdSchema } from "@/lib/inventario/cilindros/models";
import { contextoInventario } from "../../contexto";
import FichaCilindro from "../components/ficha-cilindro";

export const metadata: Metadata = {
  title: "BA Aire - Ficha del cilindro",
  description: "Certificado, ubicación e historia de un cilindro de gas patrón",
};

export const dynamic = "force-dynamic";

export default async function FichaCilindroPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const id = CilindroIdSchema.safeParse((await params).id);
  if (!id.success) notFound();
  return <FichaCilindro id={id.data} {...(await contextoInventario())} />;
}
