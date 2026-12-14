import { redirect } from "next/navigation";

// Mantenimiento arranca en «En service»: lo que está afuera y lo abierto.
export default function MantenimientoPage() {
  redirect("/mantenimiento/en-service");
}
