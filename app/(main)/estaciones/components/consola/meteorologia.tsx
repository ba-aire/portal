import type { Historia } from "@/lib/location/historia";
import type { FullLocationData } from "@/lib/location/models";
import { formatoValor, puntoCardinal, trazo } from "./graficos";

// Meteorología de /estaciones (BAIRE-93): una celda por variable, sin tarjeta,
// sobre el fondo de la página, cada una con un gráfico chico distinto. La
// temperatura y la humedad de la cabina van debajo del título de la estación.

const LINEA = "#2f7d8f";
const GRILLA = "#d6dfe3";
const SUAVE = "#56676f";
const FUERTE = "#13394f";

function Linea({
  valores,
  texto,
}: {
  valores: Array<number | null>;
  texto: string;
}) {
  const c = trazo(valores, 120, 34);
  return (
    <svg
      width="100%"
      height="34"
      viewBox="0 0 120 34"
      preserveAspectRatio="none"
      role="img"
      aria-label={texto}
    >
      <path
        d="M0 33.5H120"
        stroke={GRILLA}
        strokeWidth="1"
        vectorEffect="non-scaling-stroke"
      />
      <path
        d={c.linea}
        fill="none"
        stroke={LINEA}
        strokeWidth="1.4"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}

function Area({
  valores,
  texto,
}: {
  valores: Array<number | null>;
  texto: string;
}) {
  const c = trazo(valores, 120, 34);
  return (
    <svg
      width="100%"
      height="34"
      viewBox="0 0 120 34"
      preserveAspectRatio="none"
      role="img"
      aria-label={texto}
    >
      <path
        d="M0 33.5H120"
        stroke={GRILLA}
        strokeWidth="1"
        vectorEffect="non-scaling-stroke"
      />
      <path d={c.area} fill={LINEA} fillOpacity="0.18" stroke="none" />
      <path
        d={c.linea}
        fill="none"
        stroke={LINEA}
        strokeWidth="1.2"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}

function Barra({ pct, texto }: { pct: number | null; texto: string }) {
  return (
    <div
      role="img"
      aria-label={texto}
      className="h-2 flex-1 overflow-hidden rounded"
      style={{ background: GRILLA }}
    >
      <div
        className="h-full"
        style={{
          width: `${Math.min(100, Math.max(0, pct ?? 0))}%`,
          background: LINEA,
        }}
      />
    </div>
  );
}

function Brujula({ grados, texto }: { grados: number | null; texto: string }) {
  return (
    <svg
      width="34"
      height="34"
      viewBox="0 0 34 34"
      role="img"
      aria-label={texto}
    >
      <circle
        cx="17"
        cy="17"
        r="15"
        fill="none"
        stroke={GRILLA}
        strokeWidth="1.5"
      />
      <path
        d="M17 2v3M32 17h-3M17 32v-3M2 17h3"
        stroke={SUAVE}
        strokeWidth="1.2"
      />
      <text
        x="17"
        y="11"
        textAnchor="middle"
        fontSize="6"
        fill={SUAVE}
        className="cs-mono"
      >
        N
      </text>
      {grados != null && (
        <g transform={`rotate(${grados} 17 17)`}>
          <path d="M17 6 L20 19 L17 17 L14 19 Z" fill={LINEA} />
          <path d="M17 17v10" stroke={LINEA} strokeWidth="1.4" />
        </g>
      )}
    </svg>
  );
}

function Barras({
  valores,
  texto,
}: {
  valores: Array<number | null>;
  texto: string;
}) {
  const max = Math.max(0, ...valores.map((v) => v ?? 0)) || 1;
  return (
    <div
      role="img"
      aria-label={texto}
      className="flex h-[34px] flex-1 items-end gap-[1.5px]"
      style={{ borderBottom: `1px solid ${GRILLA}` }}
    >
      {valores.map((v, i) => (
        <span
          // biome-ignore lint/suspicious/noArrayIndexKey: posiciones fijas (una por hora)
          key={i}
          className="flex-1"
          style={{
            height: v ? `${Math.max(8, (v / max) * 100)}%` : "0%",
            background: LINEA,
          }}
        />
      ))}
    </div>
  );
}

function Escala({ valor, texto }: { valor: number | null; texto: string }) {
  const uv = valor == null ? -1 : Math.round(valor);
  return (
    <div role="img" aria-label={texto} className="flex h-2.5 flex-1 gap-0.5">
      {Array.from({ length: 11 }, (_, i) => (
        <span
          // biome-ignore lint/suspicious/noArrayIndexKey: once posiciones fijas
          key={i}
          className="flex-1"
          style={{
            background: i < uv ? LINEA : "transparent",
            boxShadow: `inset 0 0 0 1px ${i === uv ? FUERTE : "#c3d0d6"}`,
          }}
        />
      ))}
    </div>
  );
}

function categoriaUv(uv: number | null) {
  if (uv == null) return "sin dato";
  if (uv < 3) return "bajo";
  if (uv < 6) return "moderado";
  if (uv < 8) return "alto";
  if (uv < 11) return "muy alto";
  return "extremo";
}

const n = (v: number | null | undefined) =>
  v == null || !Number.isFinite(v) ? null : v;
const hay = (vs: Array<number | null>) =>
  vs.filter((v): v is number => v != null);

interface Celda {
  nombre: string;
  valor: string;
  unidad: string;
  grafico: React.ReactNode;
  pie: string;
}

export function Meteorologia({
  data,
  historia,
}: {
  data: FullLocationData;
  historia: Historia | null;
}) {
  const horas = (p: string) => (historia?.horas[p] ?? []).map((h) => h.valor);
  const temp = horas("temp");
  const pa = horas("pa");
  const lluvia = horas("lluvia");
  const rs = horas("rs");
  const vv = (historia?.minutos.meteo ?? []).map((m) => m.valores.vv ?? null);
  const rango = (vs: Array<number | null>, d: number) => {
    const h = hay(vs);
    return h.length
      ? `${formatoValor(Math.min(...h), d)} a ${formatoValor(Math.max(...h), d)}`
      : "sin datos";
  };
  const maximo = (vs: Array<number | null>, d: number) => {
    const h = hay(vs);
    return h.length ? formatoValor(Math.max(...h), d) : "s/d";
  };
  // Tendencia de la presión: la última hora contra tres horas antes.
  const paH = hay(pa.slice(-4));
  const tendencia =
    pa.length >= 4 && pa[pa.length - 1] != null && pa[pa.length - 4] != null
      ? (pa[pa.length - 1] as number) - (pa[pa.length - 4] as number)
      : null;
  const dv = n(data.dv_mean);
  const uv = n(data.uv_mean);

  const celdas: Celda[] = [
    {
      nombre: "Temperatura",
      valor: formatoValor(n(data.temp_mean), 1),
      unidad: "°C",
      grafico: (
        <Linea valores={temp} texto="Temperatura de las últimas 24 horas" />
      ),
      pie: `24 h · ${rango(temp, 1)}`,
    },
    {
      nombre: "Humedad",
      valor: formatoValor(n(data.hr_mean), 0),
      unidad: "%",
      grafico: (
        <Barra
          pct={n(data.hr_mean)}
          texto={`Humedad relativa ${formatoValor(n(data.hr_mean), 0)} por ciento`}
        />
      ),
      pie: "0 a 100 %",
    },
    {
      nombre: "Dir. viento",
      valor: formatoValor(dv, 0),
      unidad: "°",
      grafico: (
        <Brujula
          grados={dv}
          texto={
            dv == null
              ? "Sin dato de dirección"
              : `Viento del ${puntoCardinal(dv)}, ${formatoValor(dv, 0)} grados`
          }
        />
      ),
      pie: dv == null ? "sin dato" : `del ${puntoCardinal(dv)}`,
    },
    {
      nombre: "Vel. viento",
      valor: formatoValor(n(data.vv_mean), 1),
      unidad: "m/s",
      grafico: (
        <Linea valores={vv} texto="Velocidad del viento de la última hora" />
      ),
      pie: `1 h · máx ${maximo(vv, 1)}`,
    },
    {
      nombre: "Lluvia",
      valor: formatoValor(n(data.lluvia_mean), 1),
      unidad: "mm",
      grafico: (
        <Barras
          valores={lluvia}
          texto="Lluvia por hora de las últimas 24 horas"
        />
      ),
      pie: `24 h · ${formatoValor(
        hay(lluvia).reduce((a, b) => a + b, 0),
        1,
      )} mm`,
    },
    {
      nombre: "Presión",
      valor: formatoValor(n(data.pa_mean), 0),
      unidad: "hPa",
      grafico: <Linea valores={pa} texto="Presión de las últimas 24 horas" />,
      pie:
        tendencia == null || paH.length < 2
          ? "24 h"
          : `${tendencia >= 0 ? "+" : ""}${formatoValor(tendencia, 1)} hPa en 3 h`,
    },
    {
      nombre: "Rad. solar",
      valor: formatoValor(n(data.rs_mean), 0),
      unidad: "W/m²",
      grafico: (
        <Area valores={rs} texto="Radiación solar de las últimas 24 horas" />
      ),
      pie: `24 h · máx ${maximo(rs, 0)}`,
    },
    {
      nombre: "UV",
      valor: formatoValor(uv, 0),
      unidad: "",
      grafico: (
        <Escala
          valor={uv}
          texto={`Índice UV ${formatoValor(uv, 0)}, ${categoriaUv(uv)}`}
        />
      ),
      pie: `${categoriaUv(uv)} (0 a 11+)`,
    },
  ];

  return (
    <div className="grid grid-cols-2 gap-y-5 sm:grid-cols-4 xl:grid-cols-8">
      {celdas.map((c) => (
        <div
          key={c.nombre}
          className="flex min-w-0 flex-col gap-2 border-r px-3.5 pt-1 pb-0.5"
          style={{ borderColor: GRILLA }}
        >
          <span
            className="whitespace-nowrap text-[11px] tracking-[0.06em]"
            style={{ color: SUAVE }}
          >
            {c.nombre}
          </span>
          <span className="flex items-baseline gap-1 whitespace-nowrap">
            <span
              className="cs-mono text-[22px] font-medium leading-none"
              style={{ color: FUERTE }}
            >
              {c.valor}
            </span>
            {c.valor !== "s/d" && (
              <span className="text-[11px]" style={{ color: SUAVE }}>
                {c.unidad}
              </span>
            )}
          </span>
          <div className="flex h-[34px] items-center">{c.grafico}</div>
          <span
            className="cs-mono truncate text-[10px]"
            style={{ color: SUAVE }}
          >
            {c.pie}
          </span>
        </div>
      ))}
    </div>
  );
}
