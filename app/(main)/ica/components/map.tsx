"use client";

import type { Popup as PopupMaplibre } from "maplibre-gl";
import { useEffect, useRef, useState } from "react";
// biome-ignore lint/suspicious/noShadowRestrictedNames: "Map" es el nombre del componente de react-map-gl
import Map, {
  Layer,
  type MapRef,
  Marker,
  Popup,
  Source,
} from "react-map-gl/maplibre";
import { CALLES, ESTILO, ZONA, ZOOM_CALLES } from "@/lib/ica/mapa";
import type { IcaCategoria, IcaEstacion, Indice } from "@/lib/ica/models";
import {
  COLOR_SIN_DATO,
  colorDeTexto,
  desplazamientoPopup,
  franjaLibre,
} from "@/lib/ica/presentacion";
import { DetalleEstacion } from "./detalle-estacion";

// MapLibre arma el mapa en un worker, un archivo aparte que el bundler no encuentra
// solo: así Next lo publica con el resto (lo pide su documentación).
const WORKER = new URL(
  "maplibre-gl/dist/maplibre-gl-worker.mjs",
  import.meta.url,
).toString();

// El centro de la Ciudad, para ver las cuatro estaciones sin mover el mapa.
const VISTA_INICIAL = { longitude: -58.42, latitude: -34.63, zoom: 11 };

/**
 * Lo que flota sobre el mapa (la tarjeta de la Ciudad, el selector de hora, la
 * leyenda) lleva este atributo, para que el popup de una estación no quede
 * debajo. Ver desplazamientoPopup().
 */
export const SOBRE_EL_MAPA = "data-sobre-mapa";

/** El detalle de la estación dentro del popup: el mapa le fija el alto máximo. */
export const DETALLE_ESTACION = "data-detalle-estacion";

export default function IcaMap({
  indice,
  estaciones,
  categorias,
  enHora,
  atenuado = false,
}: {
  /** El índice de `estaciones` (no el elegido, que puede estar cargando). */
  indice: Indice;
  estaciones: IcaEstacion[];
  categorias: IcaCategoria[];
  /** true = se eligió una hora en el selector. */
  enHora: boolean;
  /** Los marcadores son de la hora anterior y la nueva todavía no llegó. */
  atenuado?: boolean;
}) {
  // Las calles comunes se piden la primera vez que alguien se acerca, y quedan.
  const [cerca, setCerca] = useState(false);
  const [seleccionada, setSeleccionada] = useState<string | null>(null);

  // Una estación sin coordenadas en dim.stations no se dibuja: no se inventa
  // una posición.
  const ubicadas = estaciones.filter(
    (e): e is IcaEstacion & { latitude: number; longitude: number } =>
      e.latitude !== null && e.longitude !== null,
  );
  const activa = ubicadas.find((e) => e.station_code === seleccionada);

  // Al abrir el popup, se mueve el mapa lo justo para que se vea entero: dentro
  // del mapa y sin quedar debajo de las tarjetas que flotan encima. Una vez,
  // al abrirlo: después el usuario mueve el mapa como quiera.
  const mapa = useRef<MapRef>(null);
  const popup = useRef<PopupMaplibre>(null);
  const codigoActiva = activa?.station_code;
  useEffect(() => {
    if (!codigoActiva) return;
    const acomodar = () => {
      const m = mapa.current;
      const elemento = popup.current?.getElement();
      if (!m || !elemento) return;
      const obstaculos = [
        ...document.querySelectorAll(`[${SOBRE_EL_MAPA}]`),
      ].map((o) => o.getBoundingClientRect());
      const cajaMapa = m.getContainer().getBoundingClientRect();
      const cajaPopup = elemento.getBoundingClientRect();

      // El detalle no puede ser más alto que el lugar libre del mapa: si no
      // entra, se desliza adentro del popup (DETALLE_ESTACION). El sobrante es
      // lo que el popup suma alrededor del detalle (márgenes y la punta).
      const detalle = elemento.querySelector<HTMLElement>(
        `[${DETALLE_ESTACION}]`,
      );
      if (detalle) {
        const { arriba, abajo } = franjaLibre(cajaPopup, cajaMapa, obstaculos);
        const sobrante = cajaPopup.height - detalle.offsetHeight;
        const alto = `${Math.max(160, Math.floor(abajo - arriba - sobrante))}px`;
        if (detalle.style.getPropertyValue("--alto-detalle") !== alto) {
          // Cambia el tamaño: el observador de abajo vuelve a acomodar.
          detalle.style.setProperty("--alto-detalle", alto);
          return;
        }
      }

      const [dx, dy] = desplazamientoPopup(cajaPopup, cajaMapa, obstaculos);
      if (dx !== 0 || dy !== 0) m.panBy([dx, dy], { duration: 300 });
    };
    // El calendario llega después y lo hace más alto: se vuelve a acomodar
    // cuando cambia de tamaño. Solo en los primeros segundos: más tarde el
    // usuario pudo haber movido el mapa a propósito.
    const observador = new ResizeObserver(() => acomodar());
    // Un cuadro después: el popup de MapLibre ya existe y tiene su tamaño.
    // Recién ahí se lo puede observar (al correr este efecto, todavía no).
    const cuadro = requestAnimationFrame(() => {
      acomodar();
      const elemento = popup.current?.getElement();
      if (elemento) observador.observe(elemento);
    });
    const fin = setTimeout(() => observador.disconnect(), 5000);
    return () => {
      cancelAnimationFrame(cuadro);
      clearTimeout(fin);
      observador.disconnect();
    };
  }, [codigoActiva]);

  return (
    <Map
      ref={mapa}
      initialViewState={VISTA_INICIAL}
      mapStyle={ESTILO}
      workerUrl={WORKER}
      maxBounds={ZONA}
      maxZoom={17}
      onZoom={(e) => {
        if (!cerca && e.viewState.zoom >= ZOOM_CALLES) setCerca(true);
      }}
    >
      {cerca && (
        <Source id="calles" type="geojson" data={CALLES.data}>
          {CALLES.capas.map(({ capa, debajoDe }) => (
            <Layer key={capa.id} {...capa} beforeId={debajoDe} />
          ))}
        </Source>
      )}
      {ubicadas.map((e) => {
        const fondo = e.color_hex ?? COLOR_SIN_DATO;
        return (
          <Marker
            key={e.station_code}
            latitude={e.latitude}
            longitude={e.longitude}
            anchor="center"
            onClick={(evento) => {
              // Sin esto el clic llega al mapa, que cierra el popup recién abierto.
              evento.originalEvent.stopPropagation();
              setSeleccionada(e.station_code);
            }}
          >
            <button
              type="button"
              aria-label={`${e.station_name}: ${e.categoria_nombre ?? "sin índice"}`}
              className="flex h-10 min-w-10 cursor-pointer items-center justify-center rounded-full border-2 border-white px-2 text-sm font-bold shadow-md shadow-black/40 transition-opacity"
              style={{
                backgroundColor: fondo,
                color: colorDeTexto(fondo),
                // Índice incompleto: borde punteado, como el círculo
                // semitransparente del visor de la EEA.
                borderStyle: e.indice_completo === false ? "dashed" : "solid",
                opacity: atenuado ? 0.45 : 1,
              }}
            >
              {e.valor ?? (e.categoria === null ? "–" : "")}
            </button>
          </Marker>
        );
      })}

      {activa && (
        <Popup
          ref={popup}
          latitude={activa.latitude}
          longitude={activa.longitude}
          closeOnClick
          onClose={() => setSeleccionada(null)}
          // Sin anchor fijo: MapLibre lo pone del lado donde entra. El detalle
          // es más alto que el cuadro de antes y, abajo de una estación del
          // sur, quedaba cortado por el borde del mapa. Lo que MapLibre no
          // sabe (las tarjetas encima) lo resuelve el efecto de arriba.
          offset={18}
          // El ancho lo da el detalle (una columna de 19rem); en un teléfono,
          // no más que el mapa (la pantalla menos sus márgenes).
          maxWidth="min(22rem, calc(100vw - 4rem))"
        >
          <DetalleEstacion
            indice={indice}
            estacion={activa}
            categorias={categorias}
            enHora={enHora}
          />
        </Popup>
      )}
    </Map>
  );
}
