import type { Metadata } from "next";
import { contextoInventario } from "../contexto";
import Repuestos from "./components/repuestos";

export const metadata: Metadata = {
  title: "BA Aire - Repuestos",
  description: "El catálogo de repuestos y su stock en cada lugar",
};

export const dynamic = "force-dynamic";

// Los repuestos son stock por lugar, no equipos (ADR 0019 de infra; data V31).
export default async function RepuestosPage() {
  return <Repuestos {...(await contextoInventario())} />;
}
