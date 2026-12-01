import { ConSubindices } from "@/components/con-subindices";
import type {
  IcaCategoria,
  IcaContaminante,
  IcaEstacion,
  Indice,
} from "@/lib/ica/models";
import {
  COLOR_SIN_DATO,
  etiquetaVentana,
  formatoConcentracion,
  franjaHoraria,
} from "@/lib/ica/presentacion";
import { CalendarioEstacion } from "./calendario-estacion";
import { Etiqueta } from "./etiqueta";

const CELDA = "px-1.5 py-1 text-right tabular-nums whitespace-nowrap";

/**
 * La concentración de cada contaminante, del peor al mejor, con el punto del
 * color de su categoría.
 *
 * EPA: la concentración con la que se calculó su subíndice, en la ventana que
 * le corresponde (NowCast, móvil de 8 h, horaria), y el subíndice.
 * EEA: el promedio de la hora tal como se mide (ppb, ppm o µg/m³) y lo que da
 * en µg/m³, que es lo que se compara contra las bandas.
 */
function TablaContaminantes({
  contaminantes,
  europeo,
  colorDe,
}: {
  contaminantes: IcaContaminante[];
  europeo: boolean;
  colorDe: (categoria: number) => string | null;
}) {
  return (
    <table className="w-full border-collapse text-xs">
      <thead>
        <tr className="border-b border-primary/15 text-gray-600">
          <th scope="col" className="px-1.5 py-1 text-left font-semibold">
            Contaminante
          </th>
          {europeo ? (
            <>
              <th scope="col" className={`${CELDA} font-semibold`}>
                Medido (1 h)
              </th>
              <th scope="col" className={`${CELDA} font-semibold`}>
                µg/m³
              </th>
            </>
          ) : (
            <>
              <th scope="col" className={`${CELDA} font-semibold`}>
                Concentración
              </th>
              <th scope="col" className={`${CELDA} font-semibold`}>
                AQI
              </th>
            </>
          )}
        </tr>
      </thead>
      <tbody>
        {contaminantes.map((c) => (
          <tr
            key={c.parameter_code}
            className="border-b border-primary/10 last:border-0"
          >
            <th scope="row" className="px-1.5 py-1 text-left font-normal">
              <span className="flex items-center gap-1.5">
                <span
                  aria-hidden
                  className="inline-block size-2.5 shrink-0 rounded-full border border-black/20"
                  style={{
                    backgroundColor: colorDe(c.categoria) ?? COLOR_SIN_DATO,
                  }}
                />
                <span className="flex flex-col leading-tight">
                  <span className="font-semibold">
                    <ConSubindices texto={c.nombre} />
                  </span>
                  {/* En la EPA cada contaminante tiene su ventana: sin
                      decirla, 48 ppb de O₃ no se sabe de qué son. */}
                  {!europeo && c.ventana && (
                    <span className="text-[11px] text-gray-600">
                      {etiquetaVentana(c.ventana)}
                    </span>
                  )}
                </span>
              </span>
            </th>
            {europeo ? (
              <>
                <td className={CELDA}>
                  {formatoConcentracion(c.medido, c.unidad_medida) ?? "—"}
                </td>
                <td className={CELDA}>
                  {formatoConcentracion(c.concentracion, null) ?? "—"}
                </td>
              </>
            ) : (
              <>
                <td className={CELDA}>
                  {formatoConcentracion(c.concentracion, c.unidad) ?? "—"}
                </td>
                <td className={`${CELDA} font-semibold`}>
                  {c.subindice ?? "—"}
                </td>
              </>
            )}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/**
 * Lo que se ve al tocar una estación en el mapa: lo que antes eran las
 * tarjetas debajo del índice de la Ciudad.
 */
export function DetalleEstacion({
  indice,
  estacion,
  categorias,
  enHora,
}: {
  indice: Indice;
  estacion: IcaEstacion;
  categorias: IcaCategoria[];
  /** true = se eligió una hora en el selector (no la última de cada estación). */
  enHora: boolean;
}) {
  const colorDe = (categoria: number) =>
    categorias.find((c) => c.categoria === categoria)?.color_hex ?? null;
  // El entorno que publica el GCBA ("Residencial-comercial"), no nuestra
  // clasificación en tránsito / industrial / fondo.
  const zona = estacion.station_zone;
  const franja = franjaHoraria(estacion.ts_hour);
  const europeo = indice === "EEA";

  return (
    // Dos columnas desde lg: con los contaminantes, la descripción y el
    // calendario, una sola no entra en el alto del mapa. A la izquierda lo de la
    // hora; a la derecha la descripción y, al final, el calendario. Más angosto
    // va todo en una columna y se desliza adentro del popup en vez de quedar
    // cortado por el borde del mapa (en un teléfono mide 360 px de alto).
    <div className="flex w-[min(19rem,calc(100vw-5rem))] flex-col gap-2 text-sm text-gray-900 max-lg:max-h-[min(26rem,60vh)] max-lg:overflow-y-auto max-sm:max-h-72 lg:grid lg:w-auto lg:grid-cols-[19rem_15rem] lg:items-start lg:gap-x-5">
      <div className="flex flex-col gap-2">
        {/* pr-7: el nombre no se mete debajo del botón de cerrar. */}
        <div className="flex flex-col pr-7">
          <span className="text-base font-bold text-primary">
            {estacion.station_name}
          </span>
          {zona && <span className="text-xs text-gray-600">{zona}</span>}
        </div>

        {estacion.categoria === null ? (
          <span className="text-gray-600">
            {enHora
              ? "Sin índice a esa hora"
              : "Sin índice en las últimas horas"}
          </span>
        ) : (
          <>
            <div className="flex flex-wrap items-center gap-2">
              <Etiqueta color={estacion.color_hex}>
                {estacion.categoria_nombre}
                {estacion.valor !== null && ` · ${estacion.valor}`}
              </Etiqueta>
              {franja && (
                <span className="text-xs text-gray-600">{franja}</span>
              )}
            </div>

            <TablaContaminantes
              contaminantes={estacion.contaminantes}
              europeo={europeo}
              colorDe={colorDe}
            />

            {/* Una estación que mide menos contaminantes da un índice "mejor"
                solo por eso. data lo marca y acá se dice. */}
            {estacion.indice_completo === false && (
              <span className="text-xs text-amber-800">
                Índice incompleto: faltan contaminantes para este tipo de
                estación.
              </span>
            )}
          </>
        )}
      </div>

      {/* lg:pt-7: en dos columnas, la derecha arranca debajo del botón de
          cerrar. */}
      <div className="flex flex-col gap-2 lg:pt-7">
        {/* La descripción oficial del sitio (planilla de estaciones del GCBA),
            no una clasificación nuestra. */}
        {estacion.station_description && (
          <span className="border-t pt-2 text-xs leading-snug text-gray-600 lg:border-t-0 lg:pt-0">
            {estacion.station_description}
          </span>
        )}

        {/* Al final: el índice DIARIO de las últimas semanas, que no depende
            de la hora elegida en el selector. */}
        <div className="border-t pt-2">
          <CalendarioEstacion
            indice={indice}
            estacion={estacion.station_code}
          />
        </div>
      </div>
    </div>
  );
}
