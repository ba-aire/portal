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
import { formatoValor, horaDelBam, horaSegundos } from "../formato";

/** El reloj de la pantalla: quieto si el equipo dejó de transmitir. */
const reloj = (hora: Date | null) => (hora ? horaSegundos(hora) : "--:--:--");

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

// Cuánto ocupa un texto, en `em`: con eso la hoja achica el número que no entra
// (1204,5 ppb en gas de span) para no empujar la unidad afuera de la pantalla.
// Son medidas de la letra: 0,54 es el ancho fijo de Share Tech Mono; las de la
// Teledyne, que usa la del sistema en negrita, van por arriba de la más ancha.
const MONO = { digito: 0.54, otro: 0.54 };
const SISTEMA = { digito: 0.66, otro: 0.34 };
const anchoValor = (l: Lectura, letra: typeof MONO) =>
  [...formatoValor(l.valor, l.decimales)].reduce(
    (em, c) => em + (/\d/.test(c) ? letra.digito : letra.otro),
    0,
  );
/** El rótulo: las letras más los subíndices, que van a 0,62. */
const anchoRotulo = (texto: string, letra: number) => {
  const sub = SUBINDICE.exec(texto)?.[0].length ?? 0;
  return (texto.length - sub) * letra + sub * 0.42;
};
const conAnchos = (valor: number, rotulo: number, unidad: number) =>
  ({
    "--em-v": valor.toFixed(2),
    "--em-p": rotulo.toFixed(2),
    "--em-u": unidad.toFixed(2),
  }) as CSSProperties;

function Filas({
  lecturas,
  fz,
  conUnidad = true,
}: {
  lecturas: Lectura[];
  fz: number;
  conUnidad?: boolean;
}) {
  // Con varias filas, la más larga decide por todas: quedan del mismo tamaño.
  const mayor = (f: (l: Lectura) => number) => Math.max(...lecturas.map(f));
  const anchos = conAnchos(
    mayor((l) => anchoValor(l, MONO)),
    mayor((l) => anchoRotulo(l.parametro, MONO.otro)),
    mayor((l) => l.unidad.length * MONO.otro),
  );
  return (
    <div className="fa-filas" style={{ ...conFz(fz), ...anchos }}>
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
          {t.estado === "alarma" && " · ALARMA"}
        </span>
        <span>{reloj(t.hora)}</span>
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
        <span>{t.estado === "alarma" ? "ALARMA" : t.modo}</span>
        <span>{reloj(t.hora)}</span>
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
        <span>{reloj(t.hora)}</span>
      </div>
      <div
        className="fa-cuerpo"
        style={conAnchos(
          anchoValor(l, SISTEMA),
          anchoRotulo(l.parametro, 0.78),
          l.unidad.length * SISTEMA.digito,
        )}
      >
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
          {t.estado === "alarma"
            ? "ALARMA"
            : t.estado === "sindatos"
              ? "Sin datos"
              : `Modo: ${t.modo}`}
        </span>
        <span className="fa-dot" style={{ background: PUNTO[t.estado] }} />
      </div>
    </div>
  );
}

/** BAM 1020: BAM 1020 y la hora del dato arriba, el valor horario abajo. */
export function PantallaBam({ t }: { t: TarjetaAnalizador }) {
  const [l] = t.lecturas;
  return (
    <div className={clasePantalla("bam", t)}>
      <div className="fa-barra">
        <span>
          {t.estado === "alarma"
            ? "ALARMA"
            : t.estado === "ok"
              ? "BAM 1020"
              : t.modo}
        </span>
        {/* Su valor es el promedio de una hora ya cerrada: se dice cuál, y no
            la hora con segundos, que parecería la de la medición. */}
        <span>{t.hora ? `${horaDelBam(t.hora)} · 1 h` : "--:--"}</span>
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
