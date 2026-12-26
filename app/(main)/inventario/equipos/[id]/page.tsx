import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { InstrumentIdSchema } from "@/lib/inventario/models";
import { pestanaEquipo } from "@/lib/inventario/titulos";
import FichaEquipo from "../../components/ficha-equipo";
import { contextoInventario } from "../../contexto";
import { nombreEquipo } from "../../nombres";

type Props = { params: Promise<{ id: string }> };

// La pestaña lleva el nombre de lo que muestra la ficha: con varias abiertas,
// «Ficha del …» en todas no las distinguía.
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const id = InstrumentIdSchema.safeParse((await params).id);
  return {
    title: pestanaEquipo(id.success ? await nombreEquipo(id.data) : null),
    description: "Datos, ubicación e historia de un equipo del inventario",
  };
}

export const dynamic = "force-dynamic";

export default async function FichaEquipoPage({ params }: Props) {
  const id = InstrumentIdSchema.safeParse((await params).id);
  if (!id.success) notFound();
  return (
    <FichaEquipo
      id={id.data}
      nombre={await nombreEquipo(id.data)}
      {...(await contextoInventario())}
    />
  );
}
