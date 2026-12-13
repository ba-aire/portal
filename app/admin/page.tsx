import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { verifySession } from "@/lib/auth-session";
import { RegisterForm } from "./form";

export const metadata = { title: "BA Aire - Usuarios" };

export default async function RegisterPage() {
  const cookie = await verifySession();
  const role = cookie.data.role;

  return (
    <main className="flex min-h-screen flex-1 flex-col items-center gap-6 overflow-y-auto p-4 md:p-6">
      {/* La página no tiene menú lateral: sin este enlace era un callejón sin
          salida y había que volver con el navegador. */}
      <Link
        href="/estaciones/centenario"
        className="inline-flex items-center gap-1.5 self-start rounded-md px-2 py-1.5 text-sm font-medium text-primary hover:bg-primary/5 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-primary"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden />
        Volver al portal
      </Link>
      <div className="flex flex-col items-center text-center">
        <h1 className="font-semibold text-xl md:text-2xl text-primary">
          Usuarios del portal
        </h1>
        <p className="text-sm text-neutral-600">
          Sistema Integrado de la Red de Calidad del Aire
        </p>
      </div>
      {role === "ADMIN" ? (
        <RegisterForm />
      ) : (
        <p className="text-sm text-neutral-700">
          Para registrar usuarios hace falta el rol de administración.
        </p>
      )}
    </main>
  );
}
