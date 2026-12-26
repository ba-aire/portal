import type { Metadata } from "next";
import { contextoInventario } from "../../inventario/contexto";
import Registro from "../components/registro";

export const metadata: Metadata = {
  title: "BA Aire - Registro de mantenimiento",
  description: "Todos los mantenimientos de los equipos y de los sitios",
};

export const dynamic = "force-dynamic";

export default async function RegistroPage() {
  return <Registro {...(await contextoInventario())} />;
}
