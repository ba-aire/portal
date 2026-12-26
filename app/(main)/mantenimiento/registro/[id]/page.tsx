import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { MantenimientoIdSchema } from "@/lib/mantenimiento/models";
import { contextoInventario } from "../../../inventario/contexto";
import FichaMantenimiento from "../../components/ficha-mantenimiento";

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const id = MantenimientoIdSchema.safeParse((await params).id);
  return {
    title: id.success
      ? `BA Aire - Mantenimiento #${id.data}`
      : "BA Aire - Mantenimiento",
    description: "Qué se hizo, dónde, con qué repuestos y su historia",
  };
}

export const dynamic = "force-dynamic";

export default async function FichaMantenimientoPage({ params }: Props) {
  const id = MantenimientoIdSchema.safeParse((await params).id);
  if (!id.success) notFound();
  return <FichaMantenimiento id={id.data} {...(await contextoInventario())} />;
}
