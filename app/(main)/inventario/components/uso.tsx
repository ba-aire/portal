import type { Cilindro } from "@/lib/inventario/cilindros/models";
import {
  ETIQUETA_USO_CILINDRO,
  usoDelCilindro,
} from "@/lib/inventario/cilindros/presentacion";

// La columna Uso de Cilindros (BAIRE-153): si el cilindro está conectado como
// patrón en su cabina o solo guardado ahí. Va aparte de la ubicación, que es
// solo el sitio. Un punto y el texto, sin chip: ocupa una línea angosta. El
// texto dice el uso; el punto solo ayuda a escanear. Equipos no tiene esta
// columna: ahí lo dice el estado (operativo es el que mide).

/** Un punto lleno si se usa, uno hueco si está guardado. */
export function Uso({ enUso, texto }: { enUso: boolean; texto: string }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 whitespace-nowrap ${enUso ? "" : "text-muted-foreground"}`}
    >
      <span
        aria-hidden
        className={`h-2 w-2 shrink-0 rounded-full ${enUso ? "bg-uso-fuerte" : "border border-slate-400"}`}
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
        cilindro.de_baja
          ? "Dado de baja"
          : "Fuera de una estación: no se conecta"
      }
    />
  );
}
