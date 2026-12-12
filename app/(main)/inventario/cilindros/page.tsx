import type { Metadata } from "next";
import { contextoInventario } from "../contexto";
import Cilindros from "./components/cilindros";

export const metadata: Metadata = {
  title: "BA Aire - Cilindros",
  description: "Los cilindros de gas patrón del inventario",
};

export const dynamic = "force-dynamic";

// Los cilindros no son equipos (ADR 0019 de infra): tienen su propia vista y su
// propio log (data V30).
export default async function CilindrosPage() {
  return <Cilindros {...(await contextoInventario())} />;
}
