import Link from "next/link";
import { withBasePath } from "@/lib/base-path";
import {
  CODIGOS_ESTACION,
  type Estacion,
  nombreEstacion,
  urlEstacion,
} from "@/lib/estaciones";
import { CIUDAD, enCiudad, type Posiciones } from "@/lib/location/mapa";
import { cn } from "@/lib/utils";
import { TEXTO } from "./escala";

// De qué lado del punto va cada nombre, para que no se pisen entre ellos ni se
// salgan del contorno.
const LADO: Record<Estacion, string> = {
  centenario: "right-full mr-0.5 top-1/2 -translate-y-1/2",
  catalinas: "right-full -mr-0.5 top-1/2",
  cordoba: "right-full -mr-0.5 bottom-1/2",
  cifa: "right-full mr-0.5 top-1/2 -translate-y-1/2",
};

/**
 * La Ciudad con las cabinas, arriba de la lista de estaciones. Un clic en una
 * lleva a su página, igual que su renglón de la lista: por eso queda afuera del
 * recorrido del teclado y de los lectores de pantalla.
 */
export function MapaCiudad({
  posiciones,
  actual,
  onIr,
}: {
  posiciones: Posiciones;
  actual: Estacion;
  onIr: () => void;
}) {
  return (
    <div aria-hidden className="mb-1 border-b border-border pt-2 pb-1">
      <div
        className="relative mx-auto h-[230px] bg-contain bg-center bg-no-repeat"
        style={{
          aspectRatio: `${CIUDAD.ancho} / ${CIUDAD.alto}`,
          backgroundImage: `url("${withBasePath(CIUDAD.archivo)}")`,
        }}
      >
        {CODIGOS_ESTACION.map((codigo) => {
          const posicion = posiciones[codigo];
          if (!posicion) return null;
          const { x, y } = enCiudad(posicion);
          const esta = codigo === actual;
          return (
            <Link
              key={codigo}
              href={urlEstacion(codigo)}
              tabIndex={-1}
              onClick={onIr}
              className="group absolute flex size-6 -translate-1/2 items-center justify-center"
              style={{ left: `${x}%`, top: `${y}%` }}
            >
              <span
                className={cn(
                  "rounded-full",
                  esta
                    ? "size-3.5 border-[2.5px] border-primary bg-accent"
                    : "size-2.5 bg-primary ring-2 ring-white",
                )}
              />
              <span
                className={cn(
                  "absolute whitespace-nowrap text-primary group-hover:underline",
                  TEXTO.chico,
                  esta ? "font-bold" : "font-medium",
                  LADO[codigo],
                )}
              >
                {nombreEstacion(codigo)}
              </span>
            </Link>
          );
        })}
      </div>
      {/* El crédito que pide la licencia de los datos (ODbL). */}
      <a
        tabIndex={-1}
        href="https://www.openstreetmap.org/copyright"
        target="_blank"
        rel="noopener noreferrer"
        title="Datos del mapa: colaboradores de OpenStreetMap, Overture Maps Foundation"
        className={cn(
          "block text-center text-tenue hover:underline",
          TEXTO.chico,
        )}
      >
        © OpenStreetMap, Overture Maps
      </a>
    </div>
  );
}
