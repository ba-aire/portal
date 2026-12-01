"use client";

import { Loader2 } from "lucide-react";
import { useMemo } from "react";
import useFetchIcaDiario from "@/hooks/useFetchIcaDiario";
import type { IcaDia, Indice } from "@/lib/ica/models";
import {
  type CeldaCalendario,
  COLOR_SIN_DATO,
  colorDeTexto,
  etiquetaDeDia,
  mesCorto,
  semanasCalendario,
} from "@/lib/ica/presentacion";
import { cn } from "@/lib/utils";

const DIAS_SEMANA = ["L", "M", "M", "J", "V", "S", "D"];

/** Lo que se dice de un día al pasar el mouse, y lo que lee un lector de pantalla. */
function descripcion(c: CeldaCalendario<IcaDia>): string {
  const fecha = etiquetaDeDia(c.fecha);
  if (c.estado === "pendiente") return `${fecha}: el día todavía no cerró`;
  if (c.estado !== "con_indice" || !c.dia) return `${fecha}: sin índice`;
  const d = c.dia;
  return [
    `${fecha}: ${d.categoria_nombre ?? ""}`,
    d.valor !== null ? `AQI ${d.valor}` : null,
    d.contaminante_nombre,
    d.indice_completo === false ? "índice incompleto" : null,
  ]
    .filter(Boolean)
    .join(" · ");
}

function Dia({ celda: c }: { celda: CeldaCalendario<IcaDia> }) {
  const numero = Number(c.fecha.slice(8, 10));
  const fondo =
    c.estado === "con_indice"
      ? (c.dia?.color_hex ?? COLOR_SIN_DATO)
      : c.estado === "sin_indice"
        ? "#E5E7EB"
        : "#FFFFFF";
  const texto = descripcion(c);
  return (
    <div
      title={texto}
      className={cn(
        "flex h-5 items-center justify-center rounded-sm border tabular-nums",
        // Incompleto, como los marcadores; pendiente, solo el contorno.
        c.estado === "con_indice" && c.dia?.indice_completo === false
          ? "border-dashed border-gray-600"
          : c.estado === "pendiente"
            ? "border-dashed border-gray-400 text-gray-400"
            : "border-transparent",
      )}
      style={{
        backgroundColor: fondo,
        color: c.estado === "con_indice" ? colorDeTexto(fondo) : undefined,
      }}
    >
      <span className="sr-only">{texto}</span>
      {/* El 1 de cada mes lleva el mes: así se lee dónde empieza. */}
      <span aria-hidden>{numero === 1 ? mesCorto(c.fecha) : numero}</span>
    </div>
  );
}

/**
 * Las últimas cinco semanas de la estación, de lunes a domingo, con el color
 * del índice DIARIO de cada día (gold.v_ica_diario): en la EPA el AQI diario
 * oficial, en la europea la peor hora del día. Sin interacción: al pasar el
 * mouse, cada día dice su fecha y su categoría.
 */
export function CalendarioEstacion({
  indice,
  estacion,
}: {
  indice: Indice;
  estacion: string;
}) {
  const { data, error } = useFetchIcaDiario(indice, estacion);

  const semanas = useMemo(
    () =>
      data
        ? semanasCalendario(data.desde, data.hoy, data.dias, indice, new Date())
        : null,
    [data, indice],
  );

  if (error) {
    return <p className="text-xs text-red-800">{error}</p>;
  }
  if (!semanas) {
    return (
      <p className="flex items-center gap-1.5 text-xs text-gray-600">
        <Loader2 aria-hidden className="size-3.5 animate-spin" />
        Cargando el calendario…
      </p>
    );
  }

  return (
    <section
      aria-label="Índice diario de las últimas semanas"
      className="flex flex-col gap-1"
    >
      <span className="text-xs font-semibold text-primary">
        Índice diario, últimas 5 semanas
      </span>
      <table className="w-full table-fixed border-separate border-spacing-0.5 text-center text-[10px] leading-none">
        <thead>
          <tr>
            {DIAS_SEMANA.map((d, i) => (
              <th
                // biome-ignore lint/suspicious/noArrayIndexKey: dos "M" (martes y miércoles)
                key={i}
                scope="col"
                className="pb-0.5 font-normal text-gray-500"
              >
                {d}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {semanas.map((semana) => (
            <tr key={semana[0].fecha}>
              {semana.map((c) => (
                <td key={c.fecha} className="p-0">
                  {c.estado !== "futuro" && <Dia celda={c} />}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
