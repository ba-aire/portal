import { redirect } from "next/navigation";

// El inventario arranca en Equipos: el menú lleva a /inventario, que queda
// marcado en todas sus pantallas.
export default function InventarioPage() {
  redirect("/inventario/equipos");
}
