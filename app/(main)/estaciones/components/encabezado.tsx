"use client";

import { Check, ChevronDown } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { ESCALA_BAJADA, ESCALA_TITULO } from "@/components/page-header";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import useAvisos from "@/hooks/useAvisos";
import {
  CODIGOS_ESTACION,
  type Estacion,
  nombreEstacion,
  urlEstacion,
} from "@/lib/estaciones";
import { textoAvisos } from "@/lib/location/avisos";
import type { Posiciones } from "@/lib/location/mapa";
import { cn } from "@/lib/utils";
import { TEXTO } from "./escala";
import { fechaLarga, horaMinuto, horaSegundos } from "./formato";
import { MapaCiudad } from "./mapa";
import { Segmentos } from "./seccion";
import { VISTAS, type Vista } from "./vista";

/**
 * La hora, con segundos, en hora argentina; la fecha, en su `title`. Arranca
 * vacía y se llena en el navegador: con la hora en el render del servidor, la
 * hidratación no coincidiría. Sin aria-live: anunciar cada segundo sería ruido.
 */
function Hora() {
  const [ahora, setAhora] = useState<Date | null>(null);
  useEffect(() => {
    setAhora(new Date());
    const id = setInterval(() => setAhora(new Date()), 1000);
    return () => clearInterval(id);
  }, []);
  return (
    <time
      title={ahora ? fechaLarga(ahora) : undefined}
      className="font-semibold tabular-nums text-primary"
    >
      {ahora ? horaSegundos(ahora) : "--:--:--"}
    </time>
  );
}

/**
 * De cuándo es lo que se ve: «En vivo» y la hora mientras llegan lecturas (cada
 * 5 s) o, si se cortó la conexión, de qué hora son las que quedaron en pantalla.
 * Ahí no va el reloj: al lado de datos viejos parecería la hora de ellos.
 */
export function EnVivo({
  cortado,
  recibido,
}: {
  cortado: boolean;
  recibido: number;
}) {
  return (
    <div
      className={cn(
        "inline-flex items-center gap-2 whitespace-nowrap text-tenue",
        TEXTO.rotulo,
      )}
    >
      <span
        role="status"
        title={
          cortado
            ? "La página vuelve a conectarse sola"
            : "Las lecturas se actualizan solas cada 5 segundos"
        }
        className={cn(
          "inline-flex items-center gap-2",
          cortado &&
            "rounded-md border border-aviso-borde bg-aviso-suave px-2.5 py-0.5 font-semibold text-aviso-fuerte",
        )}
      >
        <span
          aria-hidden
          className={cn(
            "size-2 shrink-0 rounded-full",
            cortado
              ? "bg-aviso"
              : "animate-pulse bg-ok motion-reduce:animate-none",
          )}
        />
        {cortado
          ? `Sin conexión · datos de las ${horaMinuto(recibido)}`
          : "En vivo"}
      </span>
      {!cortado && <Hora />}
    </div>
  );
}

/**
 * Las cuatro estaciones con sus avisos, los mismos del menú lateral. Se monta al
 * abrir la lista, y recién ahí los pide: en un teléfono el menú está cerrado y
 * nadie los pidió todavía.
 */
function ListaEstaciones({ actual }: { actual: Estacion }) {
  const avisos = useAvisos();
  return CODIGOS_ESTACION.map((codigo) => {
    const esta = codigo === actual;
    return (
      <DropdownMenuItem key={codigo} asChild>
        <Link
          href={urlEstacion(codigo)}
          aria-current={esta ? "page" : undefined}
        >
          <Check aria-hidden className={cn(!esta && "invisible")} />
          <span className={cn(esta && "font-semibold")}>
            {nombreEstacion(codigo)}
          </span>
          <span className="ml-auto pl-4 text-xs text-tenue">
            {textoAvisos(avisos[codigo])}
          </span>
        </Link>
      </DropdownMenuItem>
    );
  });
}

/**
 * El encabezado de la página (BAIRE-175): en un renglón, la estación, que abre la
 * lista para pasar a otra (con el mapa de dónde está cada una), de cuándo es lo
 * que se ve y la vista; debajo, de qué zona es, como la bajada de las demás
 * páginas (BAIRE-177). Antes de la primera lectura queda solo el título.
 */
export function EncabezadoEstacion({
  location,
  posiciones,
  bajada,
  recibido,
  cortado,
  vista,
  onVista,
}: {
  location: Estacion;
  /** Dónde está cada cabina; null si no se pudo leer. */
  posiciones: Posiciones | null;
  /** De qué zona es; vacía si no se pudo leer. */
  bajada: string;
  /** Cuándo llegó la última lectura (ms); null antes de la primera. */
  recibido: number | null;
  cortado: boolean;
  vista: Vista;
  onVista: (v: Vista) => void;
}) {
  const [abierta, setAbierta] = useState(false);
  return (
    <header className="flex shrink-0 flex-wrap items-center gap-x-5 gap-y-1">
      <h1
        className={cn(
          "font-bold uppercase tracking-wider text-primary",
          ESCALA_TITULO,
        )}
      >
        <DropdownMenu open={abierta} onOpenChange={setAbierta}>
          {/* El margen negativo deja la letra alineada con las tarjetas. */}
          <DropdownMenuTrigger
            title="Cambiar de estación"
            className="-ml-2 inline-flex h-8 items-center gap-1 rounded-md px-2 uppercase tracking-wider outline-hidden transition-colors hover:bg-primary/10 focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1 data-[state=open]:bg-primary/10"
          >
            Estación {nombreEstacion(location)}
            <ChevronDown aria-hidden className="size-5 shrink-0" />
          </DropdownMenuTrigger>
          {/* Con el mapa es alta: en una ventana baja, scrollea. */}
          <DropdownMenuContent
            align="start"
            className="max-h-(--radix-dropdown-menu-content-available-height) min-w-60 overflow-y-auto"
          >
            {posiciones && (
              <MapaCiudad
                posiciones={posiciones}
                actual={location}
                onIr={() => setAbierta(false)}
              />
            )}
            <ListaEstaciones actual={location} />
          </DropdownMenuContent>
        </DropdownMenu>
      </h1>
      {/* En un teléfono, entre el título y la hora; con lugar, debajo de los dos. */}
      {bajada && (
        <p
          className={cn(
            "w-full font-semibold text-primary/70 mediana:order-last",
            ESCALA_BAJADA,
          )}
        >
          {bajada}
        </p>
      )}
      {recibido != null && (
        // La vista queda a la derecha aunque el aviso de corte no le deje lugar al
        // lado (teléfonos) y baje de renglón.
        <div className="mt-1 flex w-full flex-wrap items-center gap-x-5 gap-y-2 mediana:mt-0 mediana:ml-auto mediana:w-auto [&>:last-child]:ml-auto">
          <EnVivo cortado={cortado} recibido={recibido} />
          <Segmentos
            rotulo="Vista"
            opciones={VISTAS}
            valor={vista}
            onValor={onVista}
          />
        </div>
      )}
    </header>
  );
}
