import Link from "next/link";
import { withBasePath } from "@/lib/base-path";
import {
  CODIGOS_ESTACION,
  type Estacion,
  nombreEstacion,
  urlEstacion,
} from "@/lib/estaciones";
import {
  aPixeles,
  CALLES,
  CIUDAD,
  enCiudad,
  estaEnCalles,
  type Posicion,
  type Posiciones,
} from "@/lib/location/mapa";
import { cn } from "@/lib/utils";
import { TEXTO } from "./escala";

// La cabina cae en el medio del encabezado, entre el título y la hora: a 40 px del
// borde de arriba, la mitad de su renglón. Por debajo de 900 px de marco ahí no
// queda lugar (teléfonos, tabletas) y no hay fondo: queda el mapa de la lista.
const ALTURA_CABINA = 40;
const DESDE_ANCHO = "hidden @min-[900px]/estacion:block";

/** El crédito que pide la licencia de los datos (ODbL). */
function CreditoMapa({
  className,
  tabIndex,
}: {
  className?: string;
  tabIndex?: number;
}) {
  return (
    <a
      tabIndex={tabIndex}
      href="https://www.openstreetmap.org/copyright"
      target="_blank"
      rel="noopener noreferrer"
      title="Datos del mapa: colaboradores de OpenStreetMap, Overture Maps Foundation"
      className={cn(
        "text-tenue outline-hidden hover:underline focus-visible:ring-2 focus-visible:ring-primary",
        TEXTO.chico,
        className,
      )}
    >
      © OpenStreetMap, Overture Maps
    </a>
  );
}

/**
 * El mapa de fondo de la página, con la cabina en el encabezado (BAIRE-177). Va
 * suavizado desde el archivo. El degradé deja limpio el lugar del título.
 *
 * `will-change` le da su propia capa: sin ella, cada valor nuevo de una tarjeta
 * haría dibujar otra vez las calles que tiene atrás.
 */
export function MapaFondo({ posicion }: { posicion: Posicion | undefined }) {
  if (!posicion || !estaEnCalles(posicion)) return null;
  const { x, y } = aPixeles(posicion);
  const corrido = Math.round(CALLES.ancho / 2 - x);
  return (
    <>
      <div
        aria-hidden
        data-mapa-fondo
        className={cn(
          "pointer-events-none absolute inset-0 -z-10 overflow-hidden bg-gray-50 bg-no-repeat will-change-transform",
          DESDE_ANCHO,
        )}
        style={{
          backgroundImage: `radial-gradient(ellipse 430px 95px at 170px 45px, var(--color-gray-50) 62%, transparent), url("${withBasePath(CALLES.archivo)}")`,
          backgroundPosition: `0 0, calc(50% + ${corrido}px) ${Math.round(ALTURA_CABINA - y)}px`,
        }}
      >
        <span
          className="absolute left-1/2 size-[18px] -translate-1/2 rounded-full border-[2.5px] border-primary bg-accent ring-3 ring-white"
          style={{ top: ALTURA_CABINA }}
        />
      </div>
      <CreditoMapa
        className={cn("absolute right-6 bottom-1 leading-4", DESDE_ANCHO)}
      />
    </>
  );
}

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
      <CreditoMapa tabIndex={-1} className="block text-center" />
    </div>
  );
}
