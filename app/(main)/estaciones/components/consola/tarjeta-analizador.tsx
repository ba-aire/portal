import type { EstadoFrente, TarjetaAnalizador } from "@/lib/location/frentes";
import type { PuntoHora, PuntoMinuto } from "@/lib/location/historia";
import { MODELOS_FRENTE } from "../frentes/modelos";
import { formatoValor, horaMinuto, partir, trazo } from "./graficos";
import { Pictograma } from "./pictograma";

export type VistaTarjeta = "detallada" | "compacta";

const NOMBRE_MEASUREMENT: Record<string, string> = {
  co: "CO",
  nox: "NOₓ",
  o3: "O₃",
  so2: "SO₂",
  pm10: "PM₁₀",
  pm25: "PM₂.₅",
};

/** Campo de bronze que dibuja la curva: el NOx para el 42i, el único para el resto. */
const CAMPO_CURVA: Record<string, string> = {
  co: "co",
  nox: "nox",
  o3: "o3",
  so2: "so2",
  pm10: "pm10",
  pm25: "pm25",
};

const TEXTO_ESTADO: Record<Exclude<EstadoFrente, "calibracion">, string> = {
  ok: "EN LÍNEA",
  alarma: "ALARMA",
  sindatos: "SIN DATOS",
};

const NOMBRE_MARCA = {
  ok: "ok",
  alarma: "alarma",
  calibracion: "cero, span o mantenimiento",
  nada: "sin lectura",
} as const;

function Rotulo({ texto, className }: { texto: string; className: string }) {
  const { base, sub } = partir(texto);
  return (
    <span className={className}>
      {base}
      {sub && <span className="cs-sub">{sub}</span>}
    </span>
  );
}

/** "hace 14 min" desde la última lectura (solo cuando la tarjeta está sin datos). */
function hace(ultima: Date, ahora: Date) {
  const min = Math.max(
    0,
    Math.round((ahora.getTime() - ultima.getTime()) / 60_000),
  );
  return min < 60 ? `hace ${min} min` : `hace ${Math.floor(min / 60)} h`;
}

export function TarjetaConsola({
  t,
  vista,
  minutos,
  horas,
  ultima,
  ahora,
}: {
  t: TarjetaAnalizador;
  vista: VistaTarjeta;
  /** Los 60 minutos de su measurement; undefined mientras no llegó la historia. */
  minutos?: PuntoMinuto[];
  /** Las 24 horas de PM10 (solo el BAM, que da un valor por hora). */
  horas?: PuntoHora[];
  /** Última lectura en bronze, aunque esté vencida. */
  ultima: Date | null;
  ahora: Date;
}) {
  const modelo = t.clave ? MODELOS_FRENTE[t.clave] : undefined;
  const familia = modelo?.familia ?? null;
  const horario = familia === "bam";
  const registrado = t.instrumento != null;
  const nombre =
    modelo?.nombre ??
    (t.instrumento
      ? `${t.instrumento.marca} ${t.instrumento.modelo}`
      : "No registrado");
  const subtitulo = t.instrumento
    ? `Nº ${t.instrumento.serie}`
    : `${NOMBRE_MEASUREMENT[t.measurement]} · registrar en el inventario`;
  const estadoTexto =
    t.estado === "calibracion" ? t.modo : TEXTO_ESTADO[t.estado];
  const sinDatos = t.estado === "sindatos";
  const unico = t.lecturas.length === 1;
  const unidad = t.lecturas[0].unidad;

  // Curva y barra: por minuto, o por hora para el BAM.
  const serie = horario
    ? (horas ?? []).map((h) => h.valor)
    : (minutos ?? []).map((m) => m.valores[CAMPO_CURVA[t.measurement]] ?? null);
  const curva = trazo(serie, 300, 40);
  const decimales = t.lecturas[t.lecturas.length - 1].decimales;
  const marcas = horario
    ? (horas ?? []).map((h) => ({
        t: h.t,
        estado: h.valor == null ? ("nada" as const) : ("ok" as const),
      }))
    : (minutos ?? []).map((m) => ({ t: m.t, estado: m.estado }));
  const ultimaHora = horario
    ? [...(horas ?? [])].reverse().find((h) => h.valor != null)
    : undefined;

  const valores = t.lecturas
    .map(
      (l) => `${l.parametro} ${formatoValor(l.valor, l.decimales)} ${l.unidad}`,
    )
    .join(", ");
  const descripcion = `${nombre}${t.instrumento ? `, número de serie ${t.instrumento.serie}` : ", sin registrar en el inventario"}. ${valores}. Estado: ${estadoTexto.toLowerCase()}.`;

  return (
    <article
      className="cs-tarjeta"
      data-vista={vista}
      data-registrado={registrado ? "si" : "no"}
      aria-label={descripcion}
    >
      <div className="flex items-center gap-3">
        <Pictograma familia={familia} />
        <div className="flex flex-1 flex-col gap-px min-w-0">
          <div className="flex items-center justify-between gap-2.5 min-w-0">
            <span className="text-[17px] font-semibold truncate min-w-0">
              {nombre}
            </span>
            <span className="cs-estado cs-mono" data-estado={t.estado}>
              {estadoTexto}
            </span>
          </div>
          <span
            className="cs-mono text-xs truncate"
            style={{
              color: registrado
                ? "var(--cs-suave)"
                : "var(--cs-txt-calibracion)",
            }}
          >
            {subtitulo}
          </span>
        </div>
      </div>

      <div className="flex h-16 items-center" aria-hidden="true">
        {unico ? (
          <div className="flex flex-1 items-baseline justify-between gap-3 min-w-0">
            <Rotulo
              texto={t.lecturas[0].parametro}
              className="cs-mono font-medium leading-none whitespace-nowrap text-[clamp(20px,9cqi,34px)] text-[var(--cs-codigo)]"
            />
            <span
              className="flex items-baseline gap-2 whitespace-nowrap"
              style={{ opacity: t.estado === "calibracion" ? 0.72 : 1 }}
            >
              <span
                className={
                  sinDatos
                    ? "cs-mono font-semibold leading-none text-[clamp(20px,8cqi,30px)] text-[var(--cs-suave)]"
                    : "cs-mono font-semibold leading-none text-[clamp(28px,13cqi,48px)] text-[var(--cs-valor)]"
                }
              >
                {formatoValor(t.lecturas[0].valor, t.lecturas[0].decimales)}
              </span>
              <span className="text-sm text-[var(--cs-suave)]">{unidad}</span>
            </span>
          </div>
        ) : (
          <div className="grid flex-1 grid-cols-3 items-end justify-items-center gap-2">
            {t.lecturas.map((l) => (
              <div
                key={l.parametro}
                className="flex flex-col items-start gap-1.5 min-w-0"
              >
                <Rotulo
                  texto={l.parametro}
                  className="cs-mono font-medium leading-none text-[clamp(13px,5cqi,18px)] text-[var(--cs-codigo)]"
                />
                <span
                  className="flex items-baseline gap-1 whitespace-nowrap"
                  style={{ opacity: t.estado === "calibracion" ? 0.72 : 1 }}
                >
                  <span
                    className="cs-mono font-semibold leading-none text-[clamp(20px,8cqi,30px)]"
                    style={{
                      color: sinDatos ? "var(--cs-suave)" : "var(--cs-valor)",
                    }}
                  >
                    {formatoValor(l.valor, l.decimales)}
                  </span>
                  <span className="text-xs text-[var(--cs-suave)]">
                    {l.unidad}
                  </span>
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      {vista === "detallada" && (
        <>
          <div className="flex items-stretch gap-2.5">
            <svg
              width="100%"
              height="40"
              viewBox="0 0 300 40"
              preserveAspectRatio="none"
              role="img"
              aria-label={
                horario
                  ? "Evolución de las últimas 24 horas"
                  : "Evolución de los últimos 60 minutos"
              }
              className="flex-1 min-w-0"
            >
              <path
                d="M0 3H300M0 20H300M0 37H300"
                stroke="var(--cs-grilla)"
                strokeWidth="1"
                vectorEffect="non-scaling-stroke"
              />
              <defs>
                <linearGradient
                  id={`cs-area-${t.measurement}`}
                  x1="0"
                  y1="0"
                  x2="0"
                  y2="1"
                >
                  <stop offset="0" stopColor="var(--cs-relleno)" />
                  <stop
                    offset="1"
                    stopColor="var(--cs-relleno)"
                    stopOpacity="0"
                  />
                </linearGradient>
              </defs>
              <path d={curva.area} fill={`url(#cs-area-${t.measurement})`} />
              <path
                d={curva.linea}
                fill="none"
                stroke="var(--cs-curva)"
                strokeWidth="1.75"
                strokeLinejoin="round"
                vectorEffect="non-scaling-stroke"
              />
            </svg>
            <div className="cs-mono flex flex-none flex-col justify-between text-right text-[11px] leading-none text-[var(--cs-suave)]">
              <span>máx {formatoValor(curva.max, decimales)}</span>
              <span>mín {formatoValor(curva.min, decimales)}</span>
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <div
              className="flex h-2 items-end"
              style={{ gap: horario ? 3 : 1.5 }}
              aria-hidden="true"
            >
              {marcas.map((m) => (
                <span
                  key={m.t}
                  className="cs-marca"
                  data-estado={m.estado}
                  title={`${horaMinuto(m.t)} · ${NOMBRE_MARCA[m.estado]}`}
                />
              ))}
            </div>
            <div className="cs-mono flex justify-between gap-2 text-[11px] text-[var(--cs-suave)]">
              <span>{horario ? "Últimas 24 h" : "Última hora"}</span>
              {sinDatos && ultima && (
                <span className="text-[var(--cs-txt-calibracion)]">
                  {horaMinuto(ultima)} · {hace(ultima, ahora)}
                </span>
              )}
              {!sinDatos && ultimaHora && (
                <span>valor de las {horaMinuto(ultimaHora.t)}</span>
              )}
            </div>
          </div>
        </>
      )}
    </article>
  );
}
