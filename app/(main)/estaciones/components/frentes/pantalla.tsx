/**
 * @file La pantalla de cada frente de analizador (BAIRE-93): texto real en
 * HTML, posicionado sobre el marco del chasis (chasis.tsx). Imita el estilo de
 * la pantalla de cada equipo, agrandada, y escala con el ancho de la tarjeta
 * (unidades `cqi` de container query, ver frentes.css).
 *
 * El reloj muestra la hora de la ÚLTIMA LECTURA, con segundos: un equipo que
 * dejó de transmitir se ve con el reloj quieto mientras los demás avanzan.
 */
import type { CSSProperties } from "react";
import type {
  EstadoFrente,
  Lectura,
  TarjetaAnalizador,
} from "@/lib/location/frentes";
import { cn } from "@/lib/utils";

const ZONA = "America/Argentina/Buenos_Aires";

export function formatoValor(v: number | null, decimales: number): string {
  if (v == null || !Number.isFinite(v)) return "s/d";
  return v.toLocaleString("es-AR", {
    minimumFractionDigits: decimales,
    maximumFractionDigits: decimales,
  });
}

export function formatoHora(hora: Date | null): string {
  if (!hora) return "--:--:--";
  return hora.toLocaleTimeString("es-AR", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
    timeZone: ZONA,
  });
}

// Los subíndices Unicode (NO₂, PM₂.₅) van en una fuente proporcional: en la
// monoespaciada de la pantalla el punto de PM₂.₅ ocupaba una celda entera.
const SUBINDICE = /[₀-₉]+(?:\.[₀-₉]+)?/;
function Rotulo({ texto }: { texto: string }) {
  const m = SUBINDICE.exec(texto);
  if (!m) return texto;
  const normal = [...m[0]]
    .map((c) =>
      c === "." ? "." : String.fromCharCode(c.charCodeAt(0) - 0x2050),
    )
    .join("");
  return (
    <>
      {texto.slice(0, m.index)}
      <span className="fa-sub">{normal}</span>
      {texto.slice(m.index + m[0].length)}
    </>
  );
}

const CLASE_ESTADO: Record<EstadoFrente, string> = {
  ok: "est-ok",
  alarma: "est-alarma",
  calibracion: "est-calibracion",
  sindatos: "est-sindatos",
};

function clasePantalla(familia: string, t: TarjetaAnalizador, extra?: string) {
  return cn("fa-lcd", `fa-lcd--${familia}`, CLASE_ESTADO[t.estado], extra);
}

const conFz = (fz: number) => ({ "--fz": fz }) as CSSProperties;

function Filas({
  lecturas,
  fz,
  conUnidad = true,
}: {
  lecturas: Lectura[];
  fz: number;
  conUnidad?: boolean;
}) {
  return (
    <div className="fa-filas" style={conFz(fz)}>
      {lecturas.map((l) => (
        <div className="fa-fila" key={l.parametro}>
          <span className="fa-p">
            <Rotulo texto={l.parametro} />
          </span>
          <span className="fa-v">{formatoValor(l.valor, l.decimales)}</span>
          {conUnidad ? <span className="fa-u">{l.unidad}</span> : <span />}
        </div>
      ))}
    </div>
  );
}

function Alarma() {
  return <span className="fa-titila">ALARMA</span>;
}

// Tamaño de los valores según cuántas filas haya (índice = cantidad).
const FZ_ISERIES = [0, 13, 8.4, 5.9];
const FZ_SERINUS = [0, 9, 6.5, 5.5];

/** Thermo iSeries y el frente genérico: barra de modo arriba, reloj a la derecha. */
export function PantallaIseries({
  t,
  familia = "iseries",
}: {
  t: TarjetaAnalizador;
  familia?: "iseries" | "generico";
}) {
  return (
    <div className={clasePantalla(familia, t)}>
      <div className="fa-barra">
        <span>
          {t.modo}
          {t.estado === "alarma" && (
            <>
              {" · "}
              <Alarma />
            </>
          )}
        </span>
        <span>{formatoHora(t.hora)}</span>
      </div>
      <Filas lecturas={t.lecturas} fz={FZ_ISERIES[t.lecturas.length] ?? 5.9} />
    </div>
  );
}

/** Serinus: el gas en grande con INSTANT, o la tabla de tres filas (NOx) con
 * la unidad solo en el pie, como el equipo. */
export function PantallaSerinus({ t }: { t: TarjetaAnalizador }) {
  const [primera] = t.lecturas;
  return (
    <div className={clasePantalla("serinus", t)}>
      {t.lecturas.length === 1 ? (
        <>
          <div className="fa-cab">
            <Rotulo texto={primera.parametro} />
          </div>
          <div className="fa-filas" style={conFz(FZ_SERINUS[1])}>
            <div className="fa-fila">
              <span className="fa-lbl">INSTANT:</span>
              <span className="fa-v">
                {formatoValor(primera.valor, primera.decimales)}
              </span>
              <span />
            </div>
          </div>
        </>
      ) : (
        <Filas
          lecturas={t.lecturas}
          fz={FZ_SERINUS[t.lecturas.length] ?? 5.5}
          conUnidad={false}
        />
      )}
      <div className="fa-pie">
        <span>{t.estado === "alarma" ? <Alarma /> : t.modo}</span>
        <span>{formatoHora(t.hora)}</span>
        <span>{primera.unidad}</span>
      </div>
    </div>
  );
}

const PUNTO: Record<EstadoFrente, string> = {
  ok: "#22e08f",
  alarma: "#ff4d6d",
  calibracion: "#f8bd34",
  sindatos: "#4a545c",
};

/** Teledyne: pantalla táctil blanca, barra azul arriba y barra de modo abajo. */
export function PantallaTeledyne({ t }: { t: TarjetaAnalizador }) {
  const [l] = t.lecturas;
  return (
    <div className={clasePantalla("teledyne", t)}>
      <div className="fa-tb">
        <span>Home</span>
        <span>{formatoHora(t.hora)}</span>
      </div>
      <div className="fa-cuerpo">
        <span className="fa-pill">
          <Rotulo texto={l.parametro} />
        </span>
        <span>
          <span className="fa-v">{formatoValor(l.valor, l.decimales)}</span>
          <span className="fa-u">{l.unidad}</span>
        </span>
      </div>
      <div className="fa-bb">
        <span>
          {t.estado === "alarma" ? (
            <Alarma />
          ) : t.estado === "sindatos" ? (
            "Sin datos"
          ) : (
            `Modo: ${t.modo}`
          )}
        </span>
        <span className="fa-dot" style={{ background: PUNTO[t.estado] }} />
      </div>
    </div>
  );
}

/** BAM 1020: BAM 1020 y el reloj arriba, el valor horario abajo. */
export function PantallaBam({ t }: { t: TarjetaAnalizador }) {
  const [l] = t.lecturas;
  return (
    <div className={clasePantalla("bam", t)}>
      <div className="fa-barra">
        <span>
          {t.estado === "alarma" ? (
            <Alarma />
          ) : t.estado === "ok" ? (
            "BAM 1020"
          ) : (
            t.modo
          )}
        </span>
        <span>{formatoHora(t.hora)}</span>
      </div>
      <div className="fa-filas" style={conFz(11)}>
        <div className="fa-fila">
          <span className="fa-lbl">
            <Rotulo texto={l.parametro} />
          </span>
          <span className="fa-v">{formatoValor(l.valor, l.decimales)}</span>
          <span className="fa-u">{l.unidad}</span>
        </div>
      </div>
    </div>
  );
}
