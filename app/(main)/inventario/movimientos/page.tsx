import type { Metadata } from "next";
import Movimientos from "../components/movimientos";
import { contextoInventario } from "../contexto";

export const metadata: Metadata = {
  title: "BA Aire - Movimientos del inventario",
  description: "Altas, instalaciones, mudanzas, retiros y anulaciones",
};

export const dynamic = "force-dynamic";

export default async function MovimientosPage() {
  return <Movimientos {...(await contextoInventario())} />;
}
