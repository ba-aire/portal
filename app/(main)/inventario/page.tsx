import type { Metadata } from "next";
import PorUbicacion from "./components/por-ubicacion";
import { contextoInventario } from "./contexto";

export const metadata: Metadata = {
  title: "BA Aire - Inventario",
  description: "Qué equipo hay en cada cabina y qué está fuera de ellas",
};

export const dynamic = "force-dynamic";

export default async function InventarioPage() {
  return <PorUbicacion {...(await contextoInventario())} />;
}
