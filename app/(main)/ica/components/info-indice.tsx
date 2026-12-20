"use client";

import katex from "katex";
import {
  AlertCircle,
  ExternalLink,
  FileText,
  Info,
  Loader2,
} from "lucide-react";
import "katex/dist/katex.min.css";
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
import {
  CONTAMINANTES,
  CONVERSION,
  type Formula,
  type Fuente,
  METODO,
} from "@/lib/ica/metodo";
import type { IcaMetodo, Indice } from "@/lib/ica/models";
import {
  numeroCorto,
  TRAMOS_AQI,
  textoTramo,
  tituloColumna,
} from "@/lib/ica/presentacion";
import { Etiqueta } from "./etiqueta";

// El modal toma el ancho de la tabla de cortes (la de la EPA tiene ocho
// columnas). Para eso el texto no puede empujar el ancho: con w-0 no aporta
// nada al ancho propio del modal, y min-w-full lo estira a lo que haya.
const SIN_ANCHO = "w-0 min-w-full";

/**
 * LaTeX a HTML con KaTeX. Los textos son constantes del repo
 * (lib/ica/metodo.ts), no datos: por eso se insertan como HTML. Lleva también
 * MathML, que es lo que leen los lectores de pantalla.
 */
function tex(fuente: string, bloque: boolean): string {
  return katex.renderToString(fuente, {
    displayMode: bloque,
    output: "htmlAndMathml",
    throwOnError: true,
  });
}

function Tex({ fuente, bloque = false }: { fuente: string; bloque?: boolean }) {
  return (
    <span
      // biome-ignore lint/security/noDangerouslySetInnerHtml: LaTeX fijo del repo, renderizado por KaTeX
      dangerouslySetInnerHTML={{ __html: tex(fuente, bloque) }}
    />
  );
}

function Seccion({
  titulo,
  children,
}: {
  titulo: string;
  children: React.ReactNode;
}) {
  return (
    <section className="flex flex-col gap-2">
      <h3 className={`${SIN_ANCHO} text-base font-bold text-primary`}>
        {titulo}
      </h3>
      {children}
    </section>
  );
}

/** La fórmula, centrada en su caja, y debajo qué es cada símbolo. */
function BloqueFormula({ formula }: { formula: Formula }) {
  return (
    <div
      className={`${SIN_ANCHO} flex flex-col gap-2 rounded-md bg-secondary/20 px-3 py-2 text-primary`}
    >
      {/* Las partes de la fórmula van lado a lado si entran; si no, una debajo
          de la otra. Si una sola parte no entra, se desliza en su caja. El
          margen de KaTeX en bloque se saca. */}
      <div className="flex flex-wrap items-center justify-center gap-x-12 overflow-x-auto text-base [&_.katex-display]:my-1">
        {formula.tex.map((parte) => (
          <Tex key={parte} fuente={parte} bloque />
        ))}
      </div>
      <dl className="grid grid-cols-[auto_1fr] gap-x-2 gap-y-1 text-xs leading-snug text-gray-700">
        {formula.donde.map(([simbolo, que]) => (
          <div key={simbolo} className="contents">
            <dt className="text-right text-primary">
              <Tex fuente={simbolo} />
            </dt>
            <dd>{que}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

/** Las categorías en filas y los contaminantes en columnas, como el documento. */
function TablaBandas({ metodo }: { metodo: IcaMetodo }) {
  const conAqi = metodo.indice === "EPA";
  return (
    // La tabla de la EPA tiene ocho columnas: el modal toma su ancho, y donde
    // no entra (un teléfono, una notebook chica) se desliza.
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

/** Cada tipo de estación, cuáles son y qué necesita para un índice completo. */
function TablaTipos({ metodo }: { metodo: IcaMetodo }) {
  return (
    <div className="overflow-x-auto">
      <table className={TABLA}>
        <thead>
          <tr className={FILA_ENCABEZADO}>
            <th scope="col" className={`${TH} text-left`}>
              Tipo de estación
            </th>
            <th scope="col" className={`${TH} text-left`}>
              Estaciones
            </th>
            <th scope="col" className={`${TH} text-left`}>
              Para un índice completo
            </th>
          </tr>
        </thead>
        <tbody>
          {CONTAMINANTES.tipos.map((t) => {
            const estaciones = metodo.estaciones
              .filter((e) => e.station_type && t.tipos.includes(e.station_type))
              .map((e) => e.station_name);
            return (
              <tr key={t.nombre} className={FILA}>
                <th scope="row" className={`${TH} text-left`}>
                  {t.nombre}
                </th>
                <td className={`${TD} text-left`}>
                  {estaciones.length > 0 ? estaciones.join(", ") : "—"}
                </td>
                <td className={`${TD} text-left`}>
                  <ConSubindices texto={t.minimo} />
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function Fuentes({ fuentes }: { fuentes: Fuente[] }) {
  return (
    <ul className={`${SIN_ANCHO} flex flex-col gap-3`}>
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
              <span className="text-sm text-gray-600">
                <ConSubindices texto={f.detalle} />
              </span>
            </div>
          </li>
        );
      })}
    </ul>
  );
}

/**
 * El botón "Info" ("Cómo se calcula el índice") y su modal: un resumen del índice que está en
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
        {/* "Info" a la vista, para que la fila del título no se alargue; el
            nombre completo, para el lector de pantalla y al pasar el mouse. */}
        <Button
          type="button"
          variant="outline"
          aria-label="Cómo se calcula el índice"
          title="Cómo se calcula el índice"
          className="h-auto self-stretch border-primary/30 bg-white text-primary shadow-sm"
        >
          <Info aria-hidden className="size-4" />
          Info
        </Button>
      </DialogTrigger>
      {/* El ancho lo da la tabla de cortes (w-fit; el texto no empuja, ver
          SIN_ANCHO): el de la EPA es más ancho que el del europeo. Nunca más
          angosto que 48rem en pantallas medianas, ni más ancho que la
          pantalla. Alto máximo y scroll propio: no entra en una notebook.
          flex en vez del grid del Dialog: el grid estiraba su columna con la
          tabla y cortaba el texto. */}
      <DialogContent className="flex max-h-[90svh] w-fit max-w-[calc(100vw-1.5rem)] flex-col overflow-y-auto rounded-lg p-4 sm:min-w-[min(48rem,calc(100vw-1.5rem))] sm:p-6">
        <DialogHeader className={`${SIN_ANCHO} pr-6 text-left`}>
          <DialogTitle className="text-primary">{texto.titulo}</DialogTitle>
          <DialogDescription>
            Un resumen del cálculo, la tabla de categorías y los documentos de
            los que sale, para ampliar.
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-col gap-5 text-sm leading-relaxed text-gray-900">
          <Seccion titulo="Resumen">
            {texto.resumen.map((p) => (
              // El párrafo que presenta una fórmula va seguido de ella.
              <div key={p.texto} className={`${SIN_ANCHO} flex flex-col gap-2`}>
                <p>
                  <ConSubindices texto={p.texto} />
                </p>
                {p.formula && <BloqueFormula formula={p.formula} />}
              </div>
            ))}
          </Seccion>

          <Seccion titulo={CONTAMINANTES.titulo}>
            <p className={SIN_ANCHO}>
              <ConSubindices texto={CONTAMINANTES.incluye[indice]} />
            </p>
            <p className={SIN_ANCHO}>{CONTAMINANTES.regla}</p>
            {data && <TablaTipos metodo={data} />}
            <ul
              className={`${SIN_ANCHO} list-disc pl-5 text-xs leading-snug text-gray-600`}
            >
              {CONTAMINANTES.notas.map((n) => (
                <li key={n}>{n}</li>
              ))}
            </ul>
          </Seccion>

          <Seccion titulo="Categorías y cortes">
            {data ? (
              <TablaBandas metodo={data} />
            ) : error ? (
              <p
                className={`${SIN_ANCHO} flex items-center gap-2 text-red-800`}
              >
                <AlertCircle aria-hidden className="size-4" />
                {error}
              </p>
            ) : (
              cargando && (
                <p
                  className={`${SIN_ANCHO} flex items-center gap-2 text-muted-foreground`}
                >
                  <Loader2 aria-hidden className="size-4 animate-spin" />
                  Cargando la tabla…
                </p>
              )
            )}
            <ul
              className={`${SIN_ANCHO} list-disc pl-5 text-xs leading-snug text-gray-600`}
            >
              {texto.notasTabla.map((n) => (
                <li key={n}>
                  <ConSubindices texto={n} />
                </li>
              ))}
            </ul>
          </Seccion>

          {indice === "EEA" && (
            <Seccion titulo={CONVERSION.titulo}>
              {CONVERSION.texto.map((p) => (
                <p key={p} className={SIN_ANCHO}>
                  <ConSubindices texto={p} />
                </p>
              ))}
              <BloqueFormula formula={CONVERSION.formula} />
              {data && data.conversion.length > 0 && (
                <TablaConversion metodo={data} />
              )}
              <ul
                className={`${SIN_ANCHO} list-disc pl-5 text-xs leading-snug text-gray-600`}
              >
                {CONVERSION.notas.map((n) => (
                  <li key={n}>
                    <ConSubindices texto={n} />
                  </li>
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
