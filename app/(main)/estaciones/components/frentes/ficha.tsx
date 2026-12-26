"use client";

import { type RefObject, useEffect, useState } from "react";
import {
  fechaBuenosAires,
  textoLimiteDeteccion,
  textoRango,
} from "@/lib/inventario/presentacion";
import { claveModelo } from "@/lib/location/frentes";
import type { InstrumentoVigente } from "@/lib/location/instrumentos";
import { MODELOS_FRENTE } from "./modelos";

/** «Thermo 42i»; un modelo sin frente propio, con la marca de la base. */
export function nombreEquipo(i: InstrumentoVigente | null): string {
  if (!i) return "Sin registrar";
  if (claveModelo(i) === "DAVIS_VANTAGEPRO2") return "Davis Vantage Pro2";
  const marca = i.marca.charAt(0) + i.marca.slice(1).toLowerCase();
  return MODELOS_FRENTE[claveModelo(i)]?.nombre ?? `${marca} ${i.modelo}`;
}

/** La ficha del equipo en el inventario; sin registrar, la lista. */
export const urlFicha = (i: InstrumentoVigente | null) =>
  i?.ficha
    ? `/inventario/equipos/${i.ficha.instrument_id}`
    : "/inventario/equipos";

/** Los datos del inventario que van al lado del frente, los que haya. */
export function datosDeFicha(
  i: InstrumentoVigente | null,
  { conRango = true, conLimite = false } = {},
): Array<[rotulo: string, valor: string]> {
  if (!i) return [];
  const f = i.ficha;
  const filas: Array<[string, string]> = [["N.º de serie", i.serie]];
  if (!f) return filas;
  if (f.desde) filas.push(["En la estación desde", fechaBuenosAires(f.desde)]);
  const m = f.mantenimiento;
  filas.push([
    "Último mantenimiento",
    m
      ? `${m.tipo} · ${m.abierto ? "abierto el " : ""}${fechaBuenosAires(m.inicio)}`
      : "Sin registrar",
  ]);
  const rango = textoRango(f);
  if (conRango && rango) filas.push(["Rango", `0 a ${rango}`]);
  const limite = textoLimiteDeteccion(f);
  if (conLimite && limite) filas.push(["Límite de detección", limite]);
  return filas;
}

export function DatosFicha({ filas }: { filas: Array<[string, string]> }) {
  return (
    <dl className="fr-datos">
      {filas.map(([rotulo, valor]) => (
        <div key={rotulo}>
          <dt>{rotulo}</dt>
          <dd>{valor}</dd>
        </div>
      ))}
    </dl>
  );
}

/**
 * El recuadro con los datos que aparece al pasar el mouse o llegar con Tab se
 * cierra con Escape sin mover el mouse (WCAG 1.4.13); vuelve a aparecer al
 * entrar de nuevo. Se abre por CSS: acá solo se sabe si se lo cerró.
 */
export function useCerrarConEscape(ref: RefObject<HTMLElement | null>) {
  const [cerrado, setCerrado] = useState(false);
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      if (e.key === "Escape" && ref.current?.matches(":hover, :focus-visible"))
        setCerrado(true);
    };
    window.addEventListener("keydown", tecla);
    return () => window.removeEventListener("keydown", tecla);
  }, [ref]);
  return { cerrado, abrir: () => setCerrado(false) };
}
