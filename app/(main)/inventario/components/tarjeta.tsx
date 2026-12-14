import { FileText } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";

/**
 * «Ver ficha», al final de la fila o de la tarjeta de cualquier lista del
 * inventario. En la fila, `claseTexto` esconde el texto si no entra: queda el
 * ícono, con su título y su nombre accesible.
 */
export function BotonVerFicha({
  href,
  de,
  claseTexto,
}: {
  href: string;
  /** Qué ficha abre, para el lector de pantalla: «del cilindro DEV-CO-0001». */
  de: string;
  claseTexto?: string;
}) {
  return (
    <Button variant="outline" size="sm" className="h-7 gap-1.5 px-2" asChild>
      <Link href={href} title="Ver ficha" aria-label={`Ver ficha ${de}`}>
        <FileText />
        <span className={claseTexto}>Ver ficha</span>
      </Link>
    </Button>
  );
}

/**
 * Un elemento de una lista del inventario cuando su tabla no entra (un
 * teléfono, una tablet, una notebook con la barra abierta): lo mismo que la
 * fila, en una tarjeta. El título lleva a la ficha.
 */
export function TarjetaInventario({
  href,
  titulo,
  subtitulo,
  insignia,
  datos,
  acciones,
}: {
  href: string;
  titulo: ReactNode;
  subtitulo?: ReactNode;
  /** Arriba a la derecha: el estado, el vencimiento. */
  insignia?: ReactNode;
  datos: [string, ReactNode][];
  acciones: ReactNode;
}) {
  return (
    <article className="flex h-full flex-col gap-3 rounded-lg border border-border bg-white p-3 shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <Link
            href={href}
            className="font-medium text-primary underline-offset-4 hover:underline"
          >
            {titulo}
          </Link>
          {subtitulo && (
            <p className="text-xs text-muted-foreground">{subtitulo}</p>
          )}
        </div>
        {insignia}
      </div>
      <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm">
        {datos.map(([termino, valor]) => (
          <div key={termino} className="contents">
            <dt className="text-muted-foreground">{termino}</dt>
            <dd className="min-w-0">{valor}</dd>
          </div>
        ))}
      </dl>
      <div className="mt-auto flex flex-wrap items-center justify-end gap-1.5">
        {acciones}
      </div>
    </article>
  );
}

/** La lista de tarjetas: una columna en un teléfono, dos desde 640 px de marco. */
export const LISTA_TARJETAS =
  "grid content-start gap-3 @min-[640px]/marco:grid-cols-2 md:min-h-0 md:overflow-y-auto";
