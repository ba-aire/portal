import { Plug } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import type { Cilindro } from "@/lib/inventario/cilindros/models";
import {
  ETIQUETA_VIGENCIA,
  formatearFecha,
  textoPlazo,
  textoVigencia,
  vigencia,
} from "@/lib/inventario/cilindros/presentacion";

// Mismos colores que el estado de los equipos (badge-estado.tsx): vencido en
// rojo, próximo a vencer (un año o menos) en naranja, vigente en turquesa.
const ESTILO = {
  vencido: "border-red-700/30 bg-red-50 text-red-800",
  vence_pronto: "border-aviso-borde bg-aviso-suave text-aviso-fuerte",
  vigente: "border-ok-borde bg-ok-suave text-ok-fuerte",
} as const;

/** El chip de la ficha, al lado del título: «Vigente», «Vence en 3 meses», «Vencido». */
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

// El color de la línea del plazo. Solo refuerza: el texto ya dice si venció
// («Venció hace…») y lo próximo a vencer se anuncia a los lectores de
// pantalla. Gris lo vigente, para que lo que pide atención se vea solo.
// Contraste de texto (≥ 4,5:1) sobre blanco y sobre la fila cebra.
const COLOR_PLAZO = {
  vigente: "text-muted-foreground",
  vence_pronto: "font-medium text-aviso-fuerte",
  vencido: "font-medium text-red-700",
} as const;

/**
 * El vencimiento de un certificado en dos líneas: la fecha, que es el dato
 * (Primer: una fecha futura precisa va absoluta), y debajo cuánto falta o
 * cuánto hace que venció, «En 1 año y 2 meses», «Venció hace 3 meses», en
 * naranja dentro del año y en rojo vencido. Sin íconos: con la fecha y el texto
 * eran ruido (BAIRE-152). De baja, solo la fecha en gris: ya no se usa.
 */
export function Vencimiento({
  cilindro,
}: {
  cilindro: Pick<Cilindro, "dias_para_vencer" | "vence_el" | "de_baja">;
}) {
  if (cilindro.de_baja) {
    return (
      <span className="whitespace-nowrap tabular-nums text-muted-foreground">
        {formatearFecha(cilindro.vence_el)}
      </span>
    );
  }
  const v = vigencia(cilindro);
  return (
    <span className="inline-flex flex-col whitespace-nowrap">
      <span className="tabular-nums">{formatearFecha(cilindro.vence_el)}</span>
      <span className={`text-xs ${COLOR_PLAZO[v]}`}>
        {v === "vence_pronto" && (
          <span className="sr-only">{ETIQUETA_VIGENCIA[v]}: </span>
        )}
        {textoPlazo(cilindro)}
      </span>
    </span>
  );
}

/** Conectado al analizador de su cabina. */
export function BadgeConectado() {
  return (
    <Badge
      variant="outline"
      className="gap-1 whitespace-nowrap border-uso-borde bg-uso-suave text-uso-fuerte"
    >
      <Plug className="h-3 w-3" aria-hidden />
      Conectado
    </Badge>
  );
}
