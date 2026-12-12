import { Plug } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import type { Cilindro } from "@/lib/inventario/cilindros/models";
import {
  textoVigencia,
  vigencia,
} from "@/lib/inventario/cilindros/presentacion";

// Mismos colores que el estado de los equipos (badge-estado.tsx): vencido en
// rojo, por vencer en ámbar, vigente sin alarma. El texto dice lo que pasa: el
// color solo ayuda a escanear.
const ESTILO = {
  vencido: "border-red-700/30 bg-red-50 text-red-800",
  vence_pronto: "border-amber-700/30 bg-amber-50 text-amber-900",
  vigente: "border-emerald-700/30 bg-emerald-50 text-emerald-800",
} as const;

/** «Venció hace 3 días», «Vence en 45 días» o «Vence el 01/03/2028». */
export function BadgeVigencia({
  cilindro,
}: {
  cilindro: Pick<Cilindro, "dias_para_vencer" | "vence_el">;
}) {
  return (
    <Badge
      variant="outline"
      className={`whitespace-nowrap ${ESTILO[vigencia(cilindro)]}`}
    >
      {textoVigencia(cilindro)}
    </Badge>
  );
}

/** Conectado al analizador de su cabina. */
export function BadgeConectado() {
  return (
    <Badge
      variant="outline"
      className="gap-1 whitespace-nowrap border-sky-700/30 bg-sky-50 text-sky-800"
    >
      <Plug className="h-3 w-3" aria-hidden />
      Conectado
    </Badge>
  );
}
