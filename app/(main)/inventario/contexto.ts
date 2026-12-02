import "server-only";
import { verifySession } from "@/lib/auth-session";
import type { CatalogoInventario } from "@/lib/inventario/models";
import { fetchCatalogoInventario } from "@/lib/inventario/repository";
import { ROLES_QUE_REVISAN } from "@/lib/revision/service";

/**
 * Lo que toda pantalla del inventario lee en el servidor: el catálogo
 * (estaciones, equipos y modelos de dim: un modelo nuevo se agrega en data,
 * R__dim_seed_models.sql, no acá) y si el usuario puede escribir. Los botones
 * salen del rol de la cookie; cada escritura lo vuelve a verificar contra la
 * base `portal`.
 */
export async function contextoInventario(): Promise<{
  catalogo: CatalogoInventario | null;
  puedeEditar: boolean;
}> {
  const { data } = await verifySession();
  let catalogo: CatalogoInventario | null = null;
  try {
    catalogo = await fetchCatalogoInventario();
  } catch (error) {
    console.error("Error leyendo el catálogo de airedb:", error);
  }
  return { catalogo, puedeEditar: ROLES_QUE_REVISAN.includes(data.role) };
}
