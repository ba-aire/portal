"use client";

import { Loader2 } from "lucide-react";
import { useMemo, useState } from "react";
import { ConSubindices } from "@/components/con-subindices";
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

/** Qué se dice de un día, debajo de la grilla y en el title de su celda. */
function descripcion(celda: CeldaCalendario<IcaDia>): string {
  const fecha = etiquetaDeDia(celda.fecha);
  switch (celda.estado) {
    case "con_indice": {
      const d = celda.dia as IcaDia;
      const partes = [
        d.categoria_nombre ?? "",
        d.valor !== null ? `AQI ${d.valor}` : "",
      ];
      const principal = d.contaminante_nombre
        ? ` · ${d.contaminante_nombre}`
        : "";
      const incompleto =
        d.indice_completo === false ? " · índice incompleto" : "";
      return `${fecha}: ${partes.filter(Boolean).join(" · ")}${principal}${incompleto}`;
    }
    case "sin_indice":
      return `${fecha}: sin índice`;
    case "pendiente":
      return `${fecha}: el día todavía no cerró`;
    default:
      return fecha;
  }
}

function Dia({
  celda: c,
  elegida,
  onElegir,
}: {
  celda: CeldaCalendario<IcaDia>;
  elegida: boolean;
  onElegir: () => void;
}) {
  const numero = Number(c.fecha.slice(8, 10));
  const fondo =
    c.estado === "con_indice"
      ? (c.dia?.color_hex ?? COLOR_SIN_DATO)
      : c.estado === "sin_indice"
        ? "#E5E7EB"
        : "#FFFFFF";
  return (
    <button
      type="button"
      title={descripcion(c)}
      aria-label={descripcion(c)}
      aria-pressed={elegida}
      onClick={onElegir}
      className={cn(
        "flex h-6 w-full cursor-pointer items-center justify-center rounded-sm border tabular-nums",
        // Incompleto, como los marcadores; pendiente, solo el contorno.
        c.estado === "con_indice" && c.dia?.indice_completo === false
          ? "border-dashed border-gray-600"
          : c.estado === "pendiente"
            ? "border-dashed border-gray-400 text-gray-400"
            : "border-transparent",
        elegida && "ring-2 ring-primary ring-offset-1",
      )}
      style={{
        backgroundColor: fondo,
        color: c.estado === "con_indice" ? colorDeTexto(fondo) : undefined,
      }}
    >
      {/* El 1 de cada mes lleva el mes: así se lee dónde empieza. */}
      {numero === 1 ? mesCorto(c.fecha) : numero}
    </button>
  );
}

/**
 * Las últimas cinco semanas de la estación, de lunes a domingo, con el color
 * del índice DIARIO de cada día (gold.v_ica_diario): en la EPA el AQI diario
 * oficial, en la europea la peor hora del día. Tocar un día lo describe abajo.
 */
export function CalendarioEstacion({
  indice,
  estacion,
}: {
  indice: Indice;
  estacion: string;
}) {
  const { data, error } = useFetchIcaDiario(indice, estacion);
  const [elegida, setElegida] = useState<string | null>(null);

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
  if (!semanas || !data) {
    return (
      <p className="flex items-center gap-1.5 text-xs text-gray-600">
        <Loader2 aria-hidden className="size-3.5 animate-spin" />
        Cargando el calendario…
      </p>
    );
  }

  const celdas = semanas.flat().filter((c) => c.estado !== "futuro");
  // Sin elegir, se describe el último día con índice (o el último cerrado).
  const descrita =
    celdas.find((c) => c.fecha === elegida) ??
    [...celdas].reverse().find((c) => c.estado === "con_indice") ??
    [...celdas].reverse().find((c) => c.estado === "sin_indice") ??
    null;

  return (
    <section
      aria-label="Índice diario de las últimas semanas"
      className="flex flex-col gap-1.5"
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
                  {c.estado !== "futuro" && (
                    <Dia
                      celda={c}
                      elegida={descrita?.fecha === c.fecha}
                      onElegir={() => setElegida(c.fecha)}
                    />
                  )}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      {descrita && (
        <span className="text-xs text-gray-700">
          <ConSubindices texto={descripcion(descrita)} />
        </span>
      )}
    </section>
  );
}
