import { Archivo_Black, Share_Tech_Mono, VT323 } from "next/font/google";
import type { TarjetaAnalizador } from "@/lib/location/frentes";
import { cn } from "@/lib/utils";
import {
  ChasisBam,
  ChasisGenerico,
  ChasisSerinus,
  ChasisTeledyne,
  ChasisThermo,
} from "./chasis";
import { MODELOS_FRENTE } from "./modelos";
import {
  formatoHora,
  formatoValor,
  PantallaBam,
  PantallaIseries,
  PantallaSerinus,
  PantallaTeledyne,
} from "./pantalla";
import "./frentes.css";

// next/font las descarga en el build y las sirve desde el portal: el CSP solo
// admite fuentes propias (font-src 'self') y en la VM no hay salida a Google.
const fuenteLcd = Share_Tech_Mono({
  weight: "400",
  subsets: ["latin"],
  variable: "--fa-fuente-lcd",
});
const fuenteSerinus = VT323({
  weight: "400",
  subsets: ["latin"],
  variable: "--fa-fuente-serinus",
});
const fuenteMarca = Archivo_Black({
  weight: "400",
  subsets: ["latin"],
  variable: "--fa-fuente-marca",
});

const NOMBRE_MEASUREMENT: Record<string, string> = {
  co: "CO",
  nox: "NOₓ",
  o3: "O₃",
  so2: "SO₂",
  pm10: "PM₁₀",
  pm25: "PM₂.₅",
};

const ESTADO_TEXTO = {
  ok: "OK",
  alarma: "en alarma",
  calibracion: "en calibración, mantenimiento o calentamiento",
  sindatos: "sin datos",
} as const;

/** La descripción que lee un lector de pantalla: el chasis es decorativo. */
function descripcion(t: TarjetaAnalizador, nombre: string) {
  const valores = t.lecturas
    .map(
      (l) => `${l.parametro} ${formatoValor(l.valor, l.decimales)} ${l.unidad}`,
    )
    .join(", ");
  const hora = t.hora ? `, última lectura ${formatoHora(t.hora)}` : "";
  return `${nombre}: ${valores}. Estado ${ESTADO_TEXTO[t.estado]}${hora}.`;
}

function Frente({ t }: { t: TarjetaAnalizador }) {
  const modelo = t.clave ? MODELOS_FRENTE[t.clave] : undefined;
  if (modelo?.familia === "thermo") {
    return (
      <>
        <ChasisThermo m={modelo} />
        <PantallaIseries t={t} />
      </>
    );
  }
  if (modelo?.familia === "serinus") {
    return (
      <>
        <ChasisSerinus m={modelo} estado={t.estado} />
        <PantallaSerinus t={t} />
      </>
    );
  }
  if (modelo?.familia === "teledyne") {
    return (
      <>
        <ChasisTeledyne m={modelo} />
        <PantallaTeledyne t={t} />
      </>
    );
  }
  if (modelo?.familia === "bam") {
    return (
      <>
        <ChasisBam />
        <PantallaBam t={t} />
      </>
    );
  }
  // Un modelo sin frente propio, o lectura sin instrumento registrado.
  const i = t.instrumento;
  return (
    <>
      <ChasisGenerico
        marca={i ? i.marca : "Equipo"}
        titulo={i ? i.modelo : "sin registrar"}
      />
      <PantallaIseries t={t} familia="generico" />
    </>
  );
}

/** El frente del analizador con sus valores en la pantalla (vista "Frentes"
 * de /estaciones). Sin `soloFrente`, dentro de un recuadro y con el aviso si no
 * hay instrumento registrado. */
export function TarjetaFrente({
  t,
  soloFrente = false,
}: {
  t: TarjetaAnalizador;
  /** Solo el equipo, sin recuadro ni texto: el aviso lo da el chasis genérico. */
  soloFrente?: boolean;
}) {
  const modelo = t.clave ? MODELOS_FRENTE[t.clave] : undefined;
  const nombre = modelo?.nombre ?? t.clave ?? "Instrumento sin registrar";
  const serie = t.instrumento ? `, número de serie ${t.instrumento.serie}` : "";
  if (soloFrente) {
    return (
      <div
        className={cn(
          "fa-equipo fa-equipo--solo",
          fuenteLcd.variable,
          fuenteSerinus.variable,
          fuenteMarca.variable,
        )}
        role="img"
        aria-label={`${NOMBRE_MEASUREMENT[t.measurement]} · ${nombre}${serie}. ${descripcion(t, nombre)}`}
      >
        <Frente t={t} />
      </div>
    );
  }
  return (
    <article
      className={cn(
        // Fondo semitransparente: el equipo resalta sobre el gris de la página.
        "flex flex-col gap-1 rounded-[10px] border border-gray-200 bg-white/55 p-1.5 min-w-0",
        !t.instrumento && "border-dashed border-status-v",
      )}
      aria-label={`${NOMBRE_MEASUREMENT[t.measurement]} · ${nombre}${serie}`}
    >
      <div
        className={cn(
          "fa-equipo",
          fuenteLcd.variable,
          fuenteSerinus.variable,
          fuenteMarca.variable,
        )}
        role="img"
        aria-label={descripcion(t, nombre)}
      >
        <Frente t={t} />
      </div>
      {!t.instrumento && (
        <p className="px-1 text-sm text-foreground">
          <strong className="text-primary">
            Llegan lecturas de {NOMBRE_MEASUREMENT[t.measurement]}, pero no hay
            ningún analizador instalado en esta cabina.
          </strong>{" "}
          Los valores se muestran igual: hay que registrar el equipo en el
          inventario.
        </p>
      )}
    </article>
  );
}
