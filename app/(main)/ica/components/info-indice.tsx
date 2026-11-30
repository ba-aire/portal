"use client";

import {
  AlertCircle,
  ExternalLink,
  FileText,
  Info,
  Loader2,
} from "lucide-react";
import { useState } from "react";
import { ConSubindices } from "@/components/con-subindices";
import { FILA, FILA_ENCABEZADO, TABLA, TD, TH } from "@/components/tabla-datos";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import useFetchIcaMetodo from "@/hooks/useFetchIcaMetodo";
import { CONVERSION, type Fuente, METODO } from "@/lib/ica/metodo";
import type { IcaMetodo, Indice } from "@/lib/ica/models";
import {
  numeroCorto,
  TRAMOS_AQI,
  textoTramo,
  tituloColumna,
} from "@/lib/ica/presentacion";
import { Etiqueta } from "./etiqueta";

function Seccion({
  titulo,
  children,
}: {
  titulo: string;
  children: React.ReactNode;
}) {
  return (
    <section className="flex flex-col gap-2">
      <h3 className="text-base font-bold text-primary">{titulo}</h3>
      {children}
    </section>
  );
}

function Formula({ children }: { children: string }) {
  return (
    <p className="overflow-x-auto rounded-md bg-secondary/20 px-3 py-2 font-mono text-sm whitespace-nowrap text-primary">
      {children}
    </p>
  );
}

/** Las categorías en filas y los contaminantes en columnas, como el documento. */
function TablaBandas({ metodo }: { metodo: IcaMetodo }) {
  const conAqi = metodo.indice === "EPA";
  return (
    // La tabla de la EPA tiene ocho columnas: en un teléfono se desliza.
    <div className="overflow-x-auto">
      <table className={TABLA}>
        <thead>
          <tr className={FILA_ENCABEZADO}>
            <th scope="col" className={`${TH} text-left`}>
              Categoría
            </th>
            {conAqi && (
              <th scope="col" className={TH}>
                AQI
              </th>
            )}
            {metodo.columnas.map((c) => (
              <th
                key={`${c.parameter_code}|${c.ventana}`}
                scope="col"
                className={TH}
              >
                <ConSubindices texto={tituloColumna(c.nombre, c.ventana)} />
                <span className="block text-xs font-normal opacity-80">
                  {c.unidad}
                </span>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {metodo.categorias.map((k) => (
            <tr key={k.categoria} className={FILA}>
              <th scope="row" className={`${TH} text-left font-normal`}>
                <Etiqueta color={k.color_hex}>{k.nombre}</Etiqueta>
              </th>
              {conAqi && (
                <td className={`${TD} whitespace-nowrap`}>
                  {TRAMOS_AQI[k.categoria] ?? "—"}
                </td>
              )}
              {metodo.columnas.map((c) => {
                const tramo = c.tramos.find((t) => t.categoria === k.categoria);
                return (
                  <td
                    key={`${c.parameter_code}|${c.ventana}`}
                    className={`${TD} whitespace-nowrap`}
                  >
                    {tramo ? textoTramo(tramo) : "—"}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function TablaConversion({ metodo }: { metodo: IcaMetodo }) {
  return (
    <div className="overflow-x-auto">
      <table className={TABLA}>
        <thead>
          <tr className={FILA_ENCABEZADO}>
            <th scope="col" className={`${TH} text-left`}>
              Gas
            </th>
            <th scope="col" className={TH}>
              M (g/mol)
            </th>
            <th scope="col" className={TH}>
              T (K)
            </th>
            <th scope="col" className={TH}>
              P (kPa)
            </th>
            <th scope="col" className={TH}>
              µg/m³ por ppb
            </th>
          </tr>
        </thead>
        <tbody>
          {metodo.conversion.map((c) => (
            <tr key={c.parameter_code} className={FILA}>
              <th scope="row" className={`${TH} text-left`}>
                <ConSubindices texto={c.nombre} />
              </th>
              <td className={TD}>{numeroCorto(c.masa_molar)}</td>
              <td className={TD}>{numeroCorto(c.temperatura_k)}</td>
              <td className={TD}>{numeroCorto(c.presion_kpa)}</td>
              <td className={TD}>{numeroCorto(c.factor)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Fuentes({ fuentes }: { fuentes: Fuente[] }) {
  return (
    <ul className="flex flex-col gap-3">
      {fuentes.map((f) => {
        const Icono = f.tipo === "pdf" ? FileText : ExternalLink;
        return (
          <li key={f.url} className="flex gap-2">
            <Icono
              aria-hidden
              className="mt-0.5 size-4 shrink-0 text-primary"
            />
            <div className="flex flex-col">
              <a
                href={f.url}
                target="_blank"
                rel="noopener noreferrer"
                className="font-semibold text-primary underline underline-offset-2 hover:text-primary/80"
              >
                {f.titulo}
                {f.tipo === "pdf" && (
                  <span className="ml-1 text-xs font-normal">(PDF)</span>
                )}
              </a>
              <span className="text-sm text-gray-600">{f.detalle}</span>
            </div>
          </li>
        );
      })}
    </ul>
  );
}

/**
 * El botón "Cómo se calcula" y su modal: un resumen del índice que está en
 * pantalla, la tabla de cortes con la que data lo calcula, la conversión de
 * ppb a µg/m³ del europeo y los documentos de los que sale todo.
 */
export function InfoIndice({ indice }: { indice: Indice }) {
  const [abierto, setAbierto] = useState(false);
  const { data, error, cargando } = useFetchIcaMetodo(indice, abierto);
  const texto = METODO[indice];

  return (
    <Dialog open={abierto} onOpenChange={setAbierto}>
      <DialogTrigger asChild>
        <Button
          type="button"
          variant="outline"
          className="h-auto self-stretch border-primary/30 bg-white text-primary shadow-sm"
        >
          <Info aria-hidden className="size-4" />
          Cómo se calcula
        </Button>
      </DialogTrigger>
      {/* Alto máximo y scroll propio: con la tabla y las fuentes no entra en
          una notebook. En un teléfono ocupa casi todo el ancho. grid-cols-1:
          sin eso la tabla ancha estira la columna del grid del Dialog y corta
          el texto, en vez de deslizarse dentro de su caja. */}
      <DialogContent className="max-h-[90vh] w-[calc(100%-1.5rem)] grid-cols-1 overflow-y-auto rounded-lg p-4 sm:max-w-3xl sm:p-6">
        <DialogHeader className="pr-6 text-left">
          <DialogTitle className="text-primary">{texto.titulo}</DialogTitle>
          <DialogDescription>
            Un resumen del cálculo, la tabla de categorías y los documentos de
            los que sale, para ampliar.
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-col gap-5 text-sm leading-relaxed text-gray-900">
          <Seccion titulo="Resumen">
            {texto.resumen.map((p, i) => (
              // El párrafo que presenta la fórmula va seguido de ella.
              <div key={p} className="flex flex-col gap-2">
                <p>
                  <ConSubindices texto={p} />
                </p>
                {i === 1 && texto.formula && <Formula>{texto.formula}</Formula>}
              </div>
            ))}
          </Seccion>

          <Seccion titulo="Categorías y cortes">
            {data ? (
              <TablaBandas metodo={data} />
            ) : error ? (
              <p className="flex items-center gap-2 text-red-800">
                <AlertCircle aria-hidden className="size-4" />
                {error}
              </p>
            ) : (
              cargando && (
                <p className="flex items-center gap-2 text-muted-foreground">
                  <Loader2 aria-hidden className="size-4 animate-spin" />
                  Cargando la tabla…
                </p>
              )
            )}
            <ul className="list-disc pl-5 text-xs leading-snug text-gray-600">
              {texto.notasTabla.map((n) => (
                <li key={n}>{n}</li>
              ))}
            </ul>
          </Seccion>

          {indice === "EEA" && (
            <Seccion titulo={CONVERSION.titulo}>
              {CONVERSION.texto.map((p) => (
                <p key={p}>
                  <ConSubindices texto={p} />
                </p>
              ))}
              <Formula>{CONVERSION.formula}</Formula>
              {data && data.conversion.length > 0 && (
                <TablaConversion metodo={data} />
              )}
              <ul className="list-disc pl-5 text-xs leading-snug text-gray-600">
                {CONVERSION.notas.map((n) => (
                  <li key={n}>{n}</li>
                ))}
              </ul>
            </Seccion>
          )}

          <Seccion titulo="Para saber más">
            <Fuentes fuentes={texto.fuentes} />
          </Seccion>
        </div>
      </DialogContent>
    </Dialog>
  );
}
