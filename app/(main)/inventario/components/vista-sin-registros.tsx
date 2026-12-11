import type { LucideIcon } from "lucide-react";
import { ESCALA_ESTADO } from "@/components/page-header";
import { cn } from "@/lib/utils";

/**
 * Una vista del inventario cuyos registros todavía no existen en la base: dice
 * qué no se registra aún y qué va a mostrar. Mismo estilo que `SinDatos`
 * (texto azul: el amarillo no llega al contraste mínimo).
 */
export default function VistaSinRegistros({
  icono: Icono,
  titulo,
  children,
}: {
  icono: LucideIcon;
  titulo: string;
  children: React.ReactNode;
}) {
  return (
    <div
      role="status"
      className="flex flex-col items-center justify-center py-12 text-center"
    >
      <div className="mb-6 rounded-full bg-secondary/30 p-6">
        <Icono className="h-14 w-14 text-primary" aria-hidden />
      </div>
      <p className={cn("mb-2 font-bold text-primary", ESCALA_ESTADO)}>
        {titulo}
      </p>
      <p className="max-w-xl text-primary/70">{children}</p>
    </div>
  );
}
