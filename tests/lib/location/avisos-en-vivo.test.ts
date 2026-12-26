import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  leerAvisos,
  publicarAvisos,
  recibirAvisos,
  sinAvisos,
  soltarAvisos,
  suscribirAvisos,
} from "@/lib/location/avisos-en-vivo";

const UNA_ALARMA = { alarma: 1, sinLectura: 0 };
const NADA = { alarma: 0, sinLectura: 0 };

beforeEach(() => {
  soltarAvisos();
  recibirAvisos({});
});

describe("los avisos del menú", () => {
  it("sin una estación abierta son los de la consulta", () => {
    recibirAvisos({ catalinas: UNA_ALARMA });
    expect(leerAvisos()).toEqual({ catalinas: UNA_ALARMA });
    expect(sinAvisos()).toEqual({});
  });

  it("en la estación abierta manda la página; en las demás, la consulta", () => {
    recibirAvisos({ catalinas: UNA_ALARMA });
    publicarAvisos("catalinas", NADA);
    expect(leerAvisos().catalinas).toEqual(NADA);
    // Una consulta atrasada no la pisa.
    recibirAvisos({ catalinas: UNA_ALARMA, cordoba: UNA_ALARMA });
    expect(leerAvisos()).toEqual({ catalinas: NADA, cordoba: UNA_ALARMA });
  });

  it("al salir de la página queda lo último hasta la próxima consulta", () => {
    publicarAvisos("catalinas", UNA_ALARMA);
    soltarAvisos();
    expect(leerAvisos().catalinas).toEqual(UNA_ALARMA);
    recibirAvisos({ catalinas: NADA });
    expect(leerAvisos().catalinas).toEqual(NADA);
  });

  it("avisa a quien está suscripto, y deja de avisarle", () => {
    const avisar = vi.fn();
    const dejar = suscribirAvisos(avisar);
    publicarAvisos("cifa", UNA_ALARMA);
    expect(avisar).toHaveBeenCalledTimes(1);
    dejar();
    recibirAvisos({});
    expect(avisar).toHaveBeenCalledTimes(1);
  });
});
