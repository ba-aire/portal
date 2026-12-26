import type { Metadata } from "next";
import { contextoInventario } from "../../inventario/contexto";
import EnService from "../components/en-service";

export const metadata: Metadata = {
  title: "BA Aire - En service",
  description:
    "Los equipos que están en el laboratorio o en el service, y los mantenimientos abiertos",
};

export const dynamic = "force-dynamic";

export default async function EnServicePage() {
  return <EnService {...(await contextoInventario())} />;
}
