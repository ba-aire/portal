import {
  plazoAlVencimiento,
  vigencia,
} from "@/lib/inventario/cilindros/presentacion";
import type { CilindroConectado } from "@/lib/location/instrumentos";

const GAS: Record<string, string> = { no: "NO", co: "CO", so2: "SO₂" };

export const gasDelCilindro = (c: CilindroConectado) =>
  GAS[c.parametro] ?? c.parametro.toUpperCase();

/** Lo que va bajo «Vence en»: «1 año y 2 meses», «Hoy» o «Vencido». */
export const plazoCilindro = (c: CilindroConectado) =>
  c.dias_para_vencer < 0
    ? "Vencido"
    : c.dias_para_vencer === 0
      ? "Hoy"
      : plazoAlVencimiento(c);

/** Amarillo si vence dentro del año, rojo si ya venció. */
export const COLOR_VENCIMIENTO = {
  vigente: "text-tenue",
  vence_pronto: "font-bold text-[#805c00]",
  vencido: "font-bold text-[#b83646]",
} as const;

export const colorVencimiento = (c: CilindroConectado) =>
  COLOR_VENCIMIENTO[vigencia(c)];
