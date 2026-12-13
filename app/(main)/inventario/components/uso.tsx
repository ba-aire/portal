import type { Cilindro } from "@/lib/inventario/cilindros/models";
import {
  ETIQUETA_USO_CILINDRO,
  usoDelCilindro,
} from "@/lib/inventario/cilindros/presentacion";
import { ESTADO_BAJA, type Instrumento } from "@/lib/inventario/models";
import { usoDelEquipo } from "@/lib/inventario/presentacion";

// La columna Uso de Equipos y Cilindros (BAIRE-153): si el aparato se usa en
// su sitio (mide, o está conectado como patrón) o solo está guardado ahí. Va
// aparte de la ubicación, que es solo el sitio. Un punto y el texto, sin chip:
// ocupa una línea angosta. El texto dice el uso; el punto solo ayuda a escanear.

/** Un punto lleno si se usa, uno hueco si está guardado. */
export function Uso({ enUso, texto }: { enUso: boolean; texto: string }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 whitespace-nowrap ${enUso ? "" : "text-muted-foreground"}`}
    >
      <span
        aria-hidden
        className={`h-2 w-2 shrink-0 rounded-full ${enUso ? "bg-sky-600" : "border border-slate-400"}`}
      />
      {texto}
    </span>
  );
}

/** Donde el uso no aplica (fuera de una cabina, de baja, una clase que no mide). */
export function SinUso({ motivo }: { motivo: string }) {
  return (
    <span className="text-muted-foreground" title={motivo}>
      —<span className="sr-only">{motivo}</span>
    </span>
  );
}

/**
 * El uso de un equipo: midiendo o guardado; donde no aplica, «—» con el
 * motivo para el title y los lectores de pantalla.
 */
export function UsoDelEquipo({
  instrumento: i,
}: {
  instrumento: Pick<
    Instrumento,
    | "station_code"
    | "measurement"
    | "mide"
    | "sitio_code"
    | "sitio_tipo"
    | "estado"
  >;
}) {
  const uso = usoDelEquipo(i);
  if (uso) return <Uso enUso={uso.uso === "midiendo"} texto={uso.texto} />;
  const motivo =
    i.estado === ESTADO_BAJA
      ? "Dado de baja"
      : !i.sitio_code
        ? "Sin ubicar"
        : !i.mide
          ? "Su clase no mide: no tiene puesto"
          : "Fuera de una cabina: no mide";
  return <SinUso motivo={motivo} />;
}

/** El uso de un cilindro: conectado o guardado; «—» de baja o fuera de una cabina. */
export function UsoDelCilindro({
  cilindro,
}: {
  cilindro: Pick<Cilindro, "de_baja" | "en_uso" | "sitio_tipo">;
}) {
  const uso = usoDelCilindro(cilindro);
  if (uso) {
    return (
      <Uso enUso={uso === "conectado"} texto={ETIQUETA_USO_CILINDRO[uso]} />
    );
  }
  return (
    <SinUso
      motivo={
        cilindro.de_baja ? "Dado de baja" : "Fuera de una cabina: no se conecta"
      }
    />
  );
}
