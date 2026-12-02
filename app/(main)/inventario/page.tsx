import type { Metadata } from "next";
import { verifySession } from "@/lib/auth-session";
import type { CatalogoInventario } from "@/lib/inventario/models";
import { fetchCatalogoInventario } from "@/lib/inventario/repository";
import { ROLES_QUE_REVISAN } from "@/lib/revision/service";
import InventarioPanel from "./components/inventario-panel";

export const metadata: Metadata = {
  title: "BA Aire - Inventario",
  description:
    "Instrumentos de la red: altas, instalaciones, mudanzas y retiros",
};

export const dynamic = "force-dynamic";

export default async function InventarioPage() {
  const { data } = await verifySession();

  // Estaciones, equipos y modelos salen de dim: un modelo nuevo se agrega en
  // data (R__dim_seed_models.sql), no acá.
  let catalogo: CatalogoInventario | null = null;
  try {
    catalogo = await fetchCatalogoInventario();
  } catch (error) {
    console.error("Error leyendo el catálogo de airedb:", error);
  }

  // Los botones se muestran según el rol de la cookie; el servidor vuelve a
  // verificar contra la base en cada escritura.
  return (
    <InventarioPanel
      catalogo={catalogo}
      puedeEditar={ROLES_QUE_REVISAN.includes(data.role)}
    />
  );
}
