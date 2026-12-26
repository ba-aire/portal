"use client";

import { Search, SlidersHorizontal, X } from "lucide-react";
import { createContext, type ReactNode, useContext, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { cn } from "@/lib/utils";

// Los filtros de las vistas del inventario (BAIRE-155). Todos filtran en el
// navegador: son decenas de equipos, no hace falta ir a la base por cada
// tecla, y se aplican al elegir, sin botón «Aplicar».
//
// Una barra compacta, como la de las tablas de datos de los sistemas de
// diseño (Carbon, shadcn, Primer): controles de 32 px, texto de 13 px, y la
// etiqueta DENTRO del control («Clase: Todas»), no encima: la fila de
// etiquetas se llevaba la mitad del alto. No es un placeholder: la etiqueta
// queda siempre visible y es el nombre accesible del control. Un filtro
// aplicado se marca (borde y fondo turquesa, valor en negrita), «Limpiar»
// los vuelve a todos a su valor de siempre, y la cuenta de resultados va en la
// misma fila y se anuncia (role="status").
//
// Con el marco angosto (un teléfono, `@container/marco` < 640 px) los
// selectores no entran: queda el buscador y un botón «Filtros» con la cantidad
// aplicada, que abre una hoja con los mismos selectores, uno debajo del otro y
// con su etiqueta encima. Con la hoja cerrada, los filtros aplicados quedan a
// la vista debajo del buscador, cada uno con su «×» para quitarlo, y «Limpiar»
// si hay más de uno: sin esa vista hay que abrir la hoja para saber qué filtra
// la lista y para sacar un filtro (Baymard, «Applied Filters» overview; el
// patrón de filtrado de Carbon pide la cantidad y limpiar sin reabrir).

export const TODAS = "__todas__";

/**
 * Un filtro aplicado: borde y fondo turquesa (`--secondary`, el de la pestaña
 * activa), y el valor en negrita, para que no dependa solo del color.
 */
const APLICADO = "border-secondary bg-secondary/10";

/**
 * Cómo se dibuja cada selector: en la barra, apilado en la hoja de «Filtros»,
 * o, con el marco angosto, solo si está aplicado, como un chip que lo quita.
 */
type Modo = "barra" | "hoja" | "chip";
const ModoSelector = createContext<Modo>("barra");

/** La barra: buscador, selectores, «Limpiar» y la cuenta de resultados. */
export function FilaFiltros({
  buscador,
  children,
  activos,
  onLimpiar,
  resultado,
}: {
  buscador?: ReactNode;
  /** Los selectores. */
  children: ReactNode;
  /** Cuántos filtros difieren de su valor de siempre (el texto no cuenta). */
  activos: number;
  onLimpiar: () => void;
  /** «8 de 20 equipos.»: se anuncia cuando cambia. */
  resultado?: ReactNode;
}) {
  const [abierta, setAbierta] = useState(false);
  const limpiar = (
    <Button
      variant="ghost"
      size="sm"
      className="h-8 gap-1 px-2 text-[13px] text-muted-foreground hover:text-foreground"
      onClick={onLimpiar}
    >
      <X className="h-3.5 w-3.5" />
      Limpiar
    </Button>
  );
  return (
    <div className="flex flex-wrap items-center gap-2">
      {buscador}
      {/* Ancho: los selectores en la misma fila. */}
      <div className="hidden @min-[640px]/marco:contents">
        {children}
        {activos > 0 && limpiar}
      </div>
      {/* Angosto: un botón con la cantidad aplicada y una hoja. */}
      <Sheet open={abierta} onOpenChange={setAbierta}>
        <SheetTrigger asChild>
          <Button
            variant="outline"
            size="sm"
            className={cn(
              "h-8 gap-1.5 bg-white px-2.5 text-[13px] @min-[640px]/marco:hidden",
              activos > 0 && APLICADO,
            )}
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            Filtros
            {activos > 0 && (
              <span className="rounded-sm bg-primary px-1 text-[11px] font-semibold leading-4 text-primary-foreground">
                {activos}
              </span>
            )}
          </Button>
        </SheetTrigger>
        <SheetContent side="bottom" className="max-h-[85svh] overflow-y-auto">
          <SheetHeader>
            <SheetTitle>Filtros</SheetTitle>
            <SheetDescription>
              Se aplican al elegirlos.{resultado ? " " : ""}
              {resultado}
            </SheetDescription>
          </SheetHeader>
          <ModoSelector.Provider value="hoja">
            <div className="grid gap-4 py-4">{children}</div>
          </ModoSelector.Provider>
          <SheetFooter className="flex-row justify-end gap-2">
            <Button variant="outline" onClick={onLimpiar}>
              Limpiar
            </Button>
            <Button onClick={() => setAbierta(false)}>Listo</Button>
          </SheetFooter>
        </SheetContent>
      </Sheet>
      {/* Angosto: los aplicados a la vista, en su propia línea. */}
      {activos > 0 && (
        <div className="flex basis-full flex-wrap items-center gap-1.5 @min-[640px]/marco:hidden">
          <ModoSelector.Provider value="chip">{children}</ModoSelector.Provider>
          {activos > 1 && limpiar}
        </div>
      )}
      {resultado && (
        <p role="status" className="ml-auto text-[13px] text-muted-foreground">
          {resultado}
        </p>
      )}
    </div>
  );
}

export function Buscador({
  id,
  valor,
  onCambio,
  placeholder = "Marca, modelo o serie",
}: {
  id: string;
  valor: string;
  onCambio: (v: string) => void;
  /** Qué se busca: es también parte del nombre accesible. */
  placeholder?: string;
}) {
  return (
    <div className="relative min-w-0 flex-1 basis-48 @min-[640px]/marco:max-w-60">
      <Search
        className="pointer-events-none absolute left-2.5 top-2 h-4 w-4 text-muted-foreground"
        aria-hidden
      />
      <Input
        id={id}
        type="search"
        value={valor}
        onChange={(e) => onCambio(e.target.value)}
        placeholder={placeholder}
        aria-label={`Buscar: ${placeholder}`}
        // 16 px en el teléfono: con menos, iOS hace zoom al enfocarlo.
        className="h-8 bg-white pl-8 md:text-[13px]"
      />
    </div>
  );
}

export function Selector({
  id,
  etiqueta,
  valor,
  onCambio,
  opciones,
  todas = "Todas",
  predeterminado = TODAS,
}: {
  id: string;
  etiqueta: string;
  valor: string;
  onCambio: (v: string) => void;
  opciones: { valor: string; texto: string }[];
  /** El texto de "sin filtro"; null si el selector no lo ofrece. */
  todas?: string | null;
  /**
   * El valor con que arranca y al que vuelve «Limpiar»: con él el filtro no
   * se marca como aplicado. TODAS salvo los que arrancan filtrando (los
   * cilindros «En el inventario»).
   */
  predeterminado?: string;
}) {
  const modo = useContext(ModoSelector);
  const aplicado = valor !== predeterminado;
  const texto =
    valor === TODAS
      ? (todas ?? "")
      : (opciones.find((o) => o.valor === valor)?.texto ?? valor);
  const items = (
    <SelectContent>
      {todas !== null && <SelectItem value={TODAS}>{todas}</SelectItem>}
      {opciones.map((o) => (
        <SelectItem key={o.valor} value={o.valor}>
          {o.texto}
        </SelectItem>
      ))}
    </SelectContent>
  );

  if (modo === "chip") {
    if (!aplicado) return null;
    return (
      <button
        type="button"
        onClick={() => onCambio(predeterminado)}
        aria-label={`Quitar el filtro ${etiqueta}: ${texto}`}
        className={cn(
          "inline-flex h-8 max-w-full items-center gap-1 rounded-full border pl-3 pr-2 text-[13px] focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1",
          APLICADO,
        )}
      >
        <span className="shrink-0 text-muted-foreground">{etiqueta}:</span>
        <span className="truncate font-semibold">{texto}</span>
        <X className="h-3.5 w-3.5 shrink-0" aria-hidden />
      </button>
    );
  }

  if (modo === "hoja") {
    // En la hoja hay lugar: la etiqueta encima, el control a todo el ancho.
    return (
      <div className="grid gap-1.5">
        <Label htmlFor={`${id}-hoja`}>{etiqueta}</Label>
        <Select value={valor} onValueChange={onCambio}>
          <SelectTrigger
            id={`${id}-hoja`}
            className={cn("bg-white", aplicado && APLICADO)}
          >
            <SelectValue />
          </SelectTrigger>
          {items}
        </Select>
      </div>
    );
  }

  return (
    <Select value={valor} onValueChange={onCambio}>
      <SelectTrigger
        id={id}
        aria-label={etiqueta}
        // El texto entero, por si se corta.
        title={`${etiqueta}: ${texto}`}
        className={cn(
          "h-8 w-auto max-w-72 gap-1.5 bg-white px-2.5 text-[13px]",
          aplicado && APLICADO,
        )}
      >
        <span className="flex! min-w-0 items-baseline gap-1">
          <span className="shrink-0 text-muted-foreground">{etiqueta}:</span>
          <span className={cn("truncate", aplicado && "font-semibold")}>
            <SelectValue />
          </span>
        </span>
      </SelectTrigger>
      {items}
    </Select>
  );
}
