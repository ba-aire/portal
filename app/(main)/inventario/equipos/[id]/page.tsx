import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { InstrumentIdSchema } from "@/lib/inventario/models";
import FichaEquipo from "../../components/ficha-equipo";
import { contextoInventario } from "../../contexto";

export const metadata: Metadata = {
  title: "BA Aire - Ficha del equipo",
  description: "Datos, ubicación e historia de un equipo del inventario",
};

export const dynamic = "force-dynamic";

export default async function FichaEquipoPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const id = InstrumentIdSchema.safeParse((await params).id);
  if (!id.success) notFound();
  return <FichaEquipo id={id.data} {...(await contextoInventario())} />;
}
