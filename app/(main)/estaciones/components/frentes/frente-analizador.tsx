import type { TarjetaAnalizador } from "@/lib/location/frentes";
import {
  ChasisBam,
  ChasisGenerico,
  ChasisSerinus,
  ChasisTeledyne,
  ChasisThermo,
} from "./chasis";
import { MODELOS_FRENTE } from "./modelos";
import {
  PantallaBam,
  PantallaIseries,
  PantallaSerinus,
  PantallaTeledyne,
} from "./pantalla";
import "./frentes.css";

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

/**
 * El frente del analizador con sus valores en la pantalla. Es un dibujo: lo que
 * dice lo repite en palabras el nombre del link que lo contiene
 * (grilla-frentes.tsx), y por eso va oculto a los lectores de pantalla.
 */
export function FrenteAnalizador({ t }: { t: TarjetaAnalizador }) {
  return (
    <div className="fa-equipo" aria-hidden="true">
      <Frente t={t} />
    </div>
  );
}
