"use client";

import { useEffect, useState } from "react";

/** Sin mensajes por este tiempo la conexión está cortada, aunque nadie avise
 * (el servidor manda uno cada 5 s): la red de la VPN se cae sin cerrarla. */
const SILENCIO_MS = 20_000;
/** Cada cuánto se controla el silencio y se reabre una conexión cerrada. */
const CONTROL_MS = 5_000;

export interface EstadoSSE<T> {
  /** El último mensaje: queda aunque la conexión se corte. */
  data: T | null;
  /** Cuándo llegó `data` (ms). */
  recibido: number | null;
  /** Llegan mensajes; false mientras conecta la primera vez y si se cortó. */
  conectado: boolean;
  /** Ya falló al menos una vez desde el último mensaje. */
  cortado: boolean;
}

/**
 * Un EventSource que se mantiene solo. El navegador reintenta por su cuenta
 * cuando se corta la red, pero no si el servidor respondió un error (un 502
 * mientras se reinicia el portal): ahí cierra el EventSource para siempre, y acá
 * se abre otro. Tampoco se entera de una conexión muerta en silencio.
 *
 * Al cambiar de url no borra `data`: quien lo usa se monta de nuevo (`key`).
 */
export default function useSSE<T>(url: string): EstadoSSE<T> {
  const [estado, setEstado] = useState<EstadoSSE<T>>({
    data: null,
    recibido: null,
    conectado: false,
    cortado: false,
  });

  useEffect(() => {
    let es: EventSource;
    let ultimo = Date.now();
    const cortar = () =>
      setEstado((e) =>
        e.cortado && !e.conectado
          ? e
          : { ...e, conectado: false, cortado: true },
      );
    const abrir = () => {
      es = new EventSource(url);
      es.onmessage = (evento: MessageEvent) => {
        let data: T;
        try {
          data = JSON.parse(evento.data);
        } catch {
          cortar();
          return;
        }
        ultimo = Date.now();
        setEstado({ data, recibido: ultimo, conectado: true, cortado: false });
      };
      // También llega acá el `event: error` que manda el servidor si falló la
      // consulta: la conexión sigue y el próximo mensaje la da por buena.
      es.onerror = cortar;
    };
    abrir();
    const control = setInterval(() => {
      const silencio = Date.now() - ultimo > SILENCIO_MS;
      if (silencio) cortar();
      if (silencio || es.readyState === EventSource.CLOSED) {
        es.close();
        ultimo = Date.now();
        abrir();
      }
    }, CONTROL_MS);
    return () => {
      clearInterval(control);
      es.close();
    };
  }, [url]);

  return estado;
}
