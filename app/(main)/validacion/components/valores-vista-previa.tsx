"use client";

import { ConSubindices } from "@/components/con-subindices";
import { FILA, FILA_ENCABEZADO, TABLA, TD, TH } from "@/components/tabla-datos";
import { formatNumero } from "@/lib/periodo";
import type { VistaPreviaParametro } from "@/lib/revision/models";
import { rotuloInstante, STATUS } from "@/lib/revision/presentacion";
import {
  VALORES_CONTEXTO_HORAS,
  VALORES_CONTEXTO_MINUTOS,
  VALORES_MAX_HORAS,
  type ValoresVistaPrevia,
  type ValorHora,
  type ValorMinuto,
} from "@/lib/revision/valores";
import { cn } from "@/lib/utils";

const ETIQUETA_STATUS = Object.fromEntries(
  STATUS.map((s) => [s.value, s.label]),
);

// Las filas del período se marcan con un borde y un fondo; las de contexto,
// antes y después, van en gris.
const DENTRO = "bg-secondary/25 font-medium";
const FUERA = "text-muted-foreground";
const MARCA = "border-l-4 border-l-secondary";

const numero = (v: number | null) => (v === null ? "s/d" : formatNumero(v));

/**
 * Los valores del período en la vista previa de una revisión (BAIRE-131):
 * minuto a minuto si es corto, hora a hora si no, nada si pasa de una semana.
 */
export default function TablaValores({
  valores,
  parametros,
}: {
  valores: ValoresVistaPrevia;
  parametros: VistaPreviaParametro[];
}) {
  if (valores.resolucion === "ninguna") {
    return (
      <p className="text-muted-foreground">
        El período toca {valores.horas} horas: para ver los valores, acotalo a{" "}
        {VALORES_MAX_HORAS / 24} días o menos.
      </p>
    );
  }
  if (valores.filas.length === 0) {
    return (
      <p className="text-muted-foreground">
        No hay valores en el período ni alrededor.
      </p>
    );
  }

  // Con todo el mismo día, alcanza con la hora.
  const conFecha =
    new Set(valores.filas.map((f) => new Date(f.instante).toDateString()))
      .size > 1;

  return (
    <div className="space-y-1">
      <p className="text-xs text-muted-foreground">
        {valores.resolucion === "minuto"
          ? `Minuto a minuto, con ${VALORES_CONTEXTO_MINUTOS} minutos antes y después. `
          : `Hora a hora, con ${VALORES_CONTEXTO_HORAS} horas antes y después. «Validado» es el promedio publicado hoy; «crudo», el de todos los minutos. `}
        Las filas marcadas caen en el período.
      </p>
      <div className="max-h-72 overflow-auto rounded-md border border-border">
        <table className={TABLA}>
          <thead className="sticky top-0 z-10">
            {valores.resolucion === "minuto" ? (
              <tr className={FILA_ENCABEZADO}>
                <th className={TH}>Minuto</th>
                {parametros.map((p) => (
                  <th key={p.parameter_code} className={TH}>
                    <ConSubindices texto={p.display_name} />
                  </th>
                ))}
              </tr>
            ) : (
              <>
                <tr className={FILA_ENCABEZADO}>
                  <th rowSpan={2} className={TH}>
                    Hora
                  </th>
                  {parametros.map((p) => (
                    <th key={p.parameter_code} colSpan={2} className={TH}>
                      <ConSubindices texto={p.display_name} />
                    </th>
                  ))}
                </tr>
                <tr className={FILA_ENCABEZADO}>
                  {parametros.flatMap((p) => [
                    <th key={`${p.parameter_code}-v`} className={TH}>
                      Validado
                    </th>,
                    <th key={`${p.parameter_code}-c`} className={TH}>
                      Crudo
                    </th>,
                  ])}
                </tr>
              </>
            )}
          </thead>
          <tbody>
            {valores.resolucion === "minuto"
              ? valores.filas.map((f) => (
                  <tr
                    key={f.instante}
                    className={cn(FILA, f.dentro ? DENTRO : FUERA)}
                  >
                    <td className={cn(TD, f.dentro && MARCA)}>
                      {rotuloInstante(f.instante, conFecha)}
                    </td>
                    {parametros.map((p) => (
                      <CeldaMinuto
                        key={p.parameter_code}
                        v={f.valores[p.parameter_code]}
                      />
                    ))}
                  </tr>
                ))
              : valores.filas.map((f) => (
                  <tr
                    key={f.instante}
                    className={cn(FILA, f.dentro ? DENTRO : FUERA)}
                  >
                    <td className={cn(TD, f.dentro && MARCA)}>
                      {rotuloInstante(f.instante, conFecha)}
                    </td>
                    {parametros.flatMap((p) =>
                      celdasHora(p.parameter_code, f.valores[p.parameter_code]),
                    )}
                  </tr>
                ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function CeldaMinuto({ v }: { v: ValorMinuto | undefined }) {
  if (!v) return <td className={TD}>—</td>;
  return (
    <td className={TD}>
      {numero(v.valor)}
      {v.status !== "ok" && (
        <span className="ml-1 text-xs font-normal text-muted-foreground">
          ({ETIQUETA_STATUS[v.status] ?? v.status})
        </span>
      )}
    </td>
  );
}

function celdasHora(codigo: string, v: ValorHora | undefined) {
  return [
    <td
      key={`${codigo}-v`}
      className={cn(TD, v?.cargada && "bg-sky-100")}
      title={v?.cargada ? "Cargada a mano" : undefined}
    >
      {v ? numero(v.validado) : "—"}
    </td>,
    <td key={`${codigo}-c`} className={TD}>
      {v ? numero(v.crudo) : "—"}
    </td>,
  ];
}
