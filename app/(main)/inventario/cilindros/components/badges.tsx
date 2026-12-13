import { Plug } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import type { Cilindro } from "@/lib/inventario/cilindros/models";
import {
  ETIQUETA_VIGENCIA,
  formatearFecha,
  textoVigencia,
  vigencia,
} from "@/lib/inventario/cilindros/presentacion";

// Mismos colores que el estado de los equipos (badge-estado.tsx): vencido en
// rojo, próximo a vencer (un año o menos) en amarillo, vigente en verde.
const ESTILO = {
  vencido: "border-red-700/30 bg-red-50 text-red-800",
  vence_pronto: "border-yellow-600/40 bg-yellow-100 text-yellow-900",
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

/**
 * La fecha de vencimiento, siempre, con el color de su vigencia (BAIRE-152).
 * Es la columna de la tabla: cuántos días faltan va en el title, y la
 * vigencia se lee también sin ver el color.
 */
export function BadgeVencimiento({
  cilindro,
}: {
  cilindro: Pick<Cilindro, "dias_para_vencer" | "vence_el">;
}) {
  const v = vigencia(cilindro);
  return (
    <Badge
      variant="outline"
      className={`whitespace-nowrap tabular-nums ${ESTILO[v]}`}
      title={textoVigencia(cilindro)}
    >
      {formatearFecha(cilindro.vence_el)}
      <span className="sr-only">: {ETIQUETA_VIGENCIA[v].toLowerCase()}</span>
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
