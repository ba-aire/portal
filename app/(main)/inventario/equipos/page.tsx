import type { Metadata } from "next";
import Equipos from "../components/equipos";
import { contextoInventario } from "../contexto";

export const metadata: Metadata = {
  title: "BA Aire - Equipos",
  description: "Los equipos del inventario, instalados o no",
};

export const dynamic = "force-dynamic";

export default async function EquiposPage() {
  return <Equipos {...(await contextoInventario())} />;
}
