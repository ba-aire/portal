/**
 * @file Los chasis de los frentes de analizador, en SVG (BAIRE-93).
 *
 * Todos usan el mismo viewBox de 480×200 y llenan la caja entera: así todas las
 * tarjetas de la grilla tienen la misma proporción. Son decorativos
 * (aria-hidden): lo que se lee va en la pantalla, que es HTML (pantalla.tsx) y
 * se posiciona encima con las coordenadas de su marco.
 *
 * Son dibujos simplificados de cada equipo, no copias: la marca va como texto
 * en su color, sin reproducir logos.
 */
import type { EstadoFrente } from "@/lib/location/frentes";
import type { ModeloFrente } from "./modelos";

type Thermo = Extract<ModeloFrente, { familia: "thermo" }>;
type Serinus = Extract<ModeloFrente, { familia: "serinus" }>;
type Teledyne = Extract<ModeloFrente, { familia: "teledyne" }>;

/** Relieve compartido: las teclas sobresalen y proyectan sombra; frentes,
 * paneles y marcos de pantalla están hundidos y llevan sombra interna. */
function Sombras() {
  return (
    <defs>
      <filter id="fa-tecla" x="-20%" y="-20%" width="150%" height="150%">
        <feDropShadow
          dx="1.1"
          dy="1.6"
          stdDeviation="1"
          floodColor="#000"
          floodOpacity=".6"
        />
      </filter>
      <filter id="fa-hundido" x="-10%" y="-10%" width="120%" height="120%">
        <feComponentTransfer in="SourceAlpha">
          <feFuncA type="table" tableValues="1 0" />
        </feComponentTransfer>
        <feGaussianBlur stdDeviation="2.2" />
        <feOffset dx="2" dy="2.8" result="sombra" />
        <feFlood floodColor="#000" floodOpacity=".6" />
        <feComposite in2="sombra" operator="in" />
        <feComposite in2="SourceAlpha" operator="in" result="interna" />
        <feMerge>
          <feMergeNode in="SourceGraphic" />
          <feMergeNode in="interna" />
        </feMerge>
      </filter>
      <filter id="fa-relieve" x="-10%" y="-10%" width="125%" height="125%">
        <feDropShadow
          dx="2.2"
          dy="3"
          stdDeviation="2"
          floodColor="#000"
          floodOpacity=".65"
        />
      </filter>
      <filter id="fa-hundido-azul" x="-10%" y="-10%" width="120%" height="120%">
        <feComponentTransfer in="SourceAlpha">
          <feFuncA type="table" tableValues="1 0" />
        </feComponentTransfer>
        <feGaussianBlur stdDeviation="2.2" />
        <feOffset dx="2.2" dy="3" result="sombra" />
        <feFlood floodColor="#08173f" floodOpacity=".85" />
        <feComposite in2="sombra" operator="in" />
        <feComposite in2="SourceAlpha" operator="in" result="interna" />
        <feMerge>
          <feMergeNode in="SourceGraphic" />
          <feMergeNode in="interna" />
        </feMerge>
      </filter>
    </defs>
  );
}

const TECLA = "url(#fa-tecla)";
const HUNDIDO = "url(#fa-hundido)";

function Svg({ children }: { children: React.ReactNode }) {
  return (
    <svg viewBox="0 0 480 200" aria-hidden="true" focusable="false">
      <Sombras />
      {children}
    </svg>
  );
}

// ---- Orejas de rack (genérico) -------------------------------------
function Orejas() {
  return [0, 454].map((x) => (
    <g key={x}>
      <rect
        x={x}
        y="2"
        width="26"
        height="196"
        fill="#d6d9dc"
        stroke="#b3b8bd"
      />
      {[16, 184].map((y) => (
        <g key={y}>
          <circle cx={x + 13} cy={y} r="5" fill="#c3c7cb" stroke="#8d9399" />
          <path
            d={`M${x + 10} ${y}h6M${x + 13} ${y - 3}v6`}
            stroke="#6f757b"
            strokeWidth="1.2"
          />
        </g>
      ))}
    </g>
  ));
}

// ---- Thermo iSeries: 42i, 48i, 5014i ----------------------------------------
export function ChasisThermo({ m }: { m: Thermo }) {
  return (
    <Svg>
      {/* Sin orejas de rack ni manijas: el frente ocupa todo el ancho, como
          los demás equipos (con las orejas el Thermo se veía más chico). */}
      <rect
        x="1"
        y="2"
        width="478"
        height="196"
        rx="3"
        fill="#e8eaec"
        stroke="#c4c8cc"
      />
      {/* Sin las orejas el frente ganó ancho: el contenido se agranda un 7 %
          y se centra (márgenes iguales a los dos lados). La pantalla HTML
          sigue esta misma cuenta en frentes.css (.fa-lcd--iseries). */}
      <g transform="translate(240 100) scale(1.07) translate(-236 -102.5)">
        <path d="M152 4v192" stroke="#cfd3d6" />
        <text
          x="88"
          y="52"
          textAnchor="middle"
          className="fa-t-thermo"
          fill="#d0202a"
        >
          Thermo
        </text>
        <text
          x="88"
          y="67"
          textAnchor="middle"
          className="fa-t-sci"
          fill="#2d2f31"
        >
          SCIENTIFIC
        </text>
        <rect
          x="34"
          y="124"
          width="110"
          height="34"
          rx="2"
          fill="#f3f4f5"
          stroke="#b2b7bc"
          filter={TECLA}
        />
        <text
          x="40"
          y="139"
          className="fa-t-sans"
          fontSize="11.5"
          fontWeight="600"
          fill="#1f2224"
        >
          {m.titulo}
        </text>
        <rect x="40" y="146.4" width="76" height="3.6" fill="#2a7fd4" />
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <path
            key={i}
            d={`M${117 + i * 3.6} 150 l2.4 -3.6 h1.6 l-2.4 3.6z`}
            fill="#2a7fd4"
          />
        ))}
        <text
          x="40"
          y="155.6"
          className="fa-t-sans"
          fontSize="5.6"
          fill="#2d3033"
        >
          {m.subtitulo}
        </text>
        {m.metodoEpa && (
          <>
            <rect x="36" y="164" width="62" height="26" rx="2" fill="#1f6fd1" />
            <text
              x="67"
              y="172"
              textAnchor="middle"
              className="fa-t-sans"
              fontSize="4.6"
              fill="#fff"
            >
              U.S. &amp; E.P.A.
            </text>
            <text
              x="67"
              y="178"
              textAnchor="middle"
              className="fa-t-sans"
              fontSize="4.6"
              fill="#fff"
            >
              {m.metodoEpa}
            </text>
            <text
              x="67"
              y="186.5"
              textAnchor="middle"
              className="fa-t-sans"
              fontSize="6"
              fill="#fff"
            >
              {m.titulo}
            </text>
          </>
        )}
        <rect
          x="160"
          y="14"
          width="278"
          height="142"
          rx="5"
          fill="#c6cace"
          stroke="#a7adb3"
          filter={HUNDIDO}
        />
        {[176, 228, 280, 332].map((x) => (
          <g key={x}>
            <path d={`M${x + 20} 156v6`} stroke="#9ea4aa" />
            <rect
              x={x}
              y="162"
              width="40"
              height="11"
              rx="3"
              fill="#dde0e3"
              stroke="#979da3"
              filter={TECLA}
            />
          </g>
        ))}
        <Interruptor x={404} y={161} />
      </g>
    </Svg>
  );
}

function Interruptor({ x, y }: { x: number; y: number }) {
  return (
    <>
      <rect
        x={x}
        y={y}
        width="18"
        height="30"
        rx="2"
        fill="#1b1b1b"
        filter={TECLA}
      />
      <rect x={x + 3} y={y + 3} width="12" height="24" rx="1" fill="#2e2e2e" />
      <text
        x={x + 9}
        y={y + 11}
        textAnchor="middle"
        fontSize="6"
        fill="#ddd"
        className="fa-t-sans"
      >
        I
      </text>
      <text
        x={x + 9}
        y={y + 24}
        textAnchor="middle"
        fontSize="6"
        fill="#ddd"
        className="fa-t-sans"
      >
        O
      </text>
    </>
  );
}

// ---- Serinus 10/30/40 (Ecotech, Acoem) --------------------------------------
// Tres LEDs de arriba abajo: rojo (alarma), amarillo (calibración o
// mantenimiento), verde (OK). Se enciende uno solo; sin datos, ninguno.
const LEDS: {
  x: number;
  y: number;
  on: string;
  off: string;
  estado: EstadoFrente;
}[] = [
  { x: 72, y: 36, on: "#ff4d6d", off: "#5e3540", estado: "alarma" },
  { x: 80, y: 56, on: "#f8bd34", off: "#5c5233", estado: "calibracion" },
  { x: 88, y: 76, on: "#22e08f", off: "#2f5443", estado: "ok" },
];
const TECLADO = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "−", "0", "+"];

export function ChasisSerinus({
  m,
  estado,
}: {
  m: Serinus;
  estado: EstadoFrente;
}) {
  return (
    <Svg>
      <rect
        x="0.5"
        y="0.5"
        width="479"
        height="199"
        rx="26"
        fill="#d8dadd"
        stroke="#b2b6bb"
      />
      <rect x="14" y="4" width="452" height="6" rx="3" fill="#eceef0" />
      <circle
        cx="38"
        cy="48"
        r="10"
        fill="#262626"
        stroke="#8a8f94"
        strokeWidth="2"
      />
      <rect x="36.5" y="43" width="3" height="10" rx="1" fill="#7b7b7b" />
      <path
        d="M68 26 H452 Q464 26 464 38 V166 Q464 178 452 178 H134 Q120 178 114 168 L58 42 Q54 26 68 26 Z"
        fill="#2b2d30"
        filter={HUNDIDO}
      />
      {LEDS.map((l) => {
        const encendido = l.estado === estado;
        return (
          <g key={l.estado}>
            <rect
              x={l.x}
              y={l.y}
              width="28"
              height="14"
              rx="7"
              fill="#5a656e"
              stroke="#39414a"
              filter={TECLA}
            />
            {encendido && (
              <circle
                cx={l.x + 14}
                cy={l.y + 7}
                r="6"
                fill={l.on}
                opacity=".3"
              />
            )}
            <circle
              cx={l.x + 14}
              cy={l.y + 7}
              r="3"
              fill={encendido ? l.on : l.off}
            />
          </g>
        );
      })}
      <rect
        x="132"
        y="36"
        width="224"
        height="106"
        rx="3"
        fill="#b7bec6"
        stroke="#8e969e"
        filter={HUNDIDO}
      />
      {[166, 262].map((x) => (
        <g key={x}>
          <rect
            x={x}
            y="145"
            width="60"
            height="13"
            rx="3"
            fill="#4a535b"
            stroke="#3c4349"
            filter={TECLA}
          />
          <rect
            x={x + 6}
            y="148.5"
            width="48"
            height="6"
            rx="1.5"
            fill="none"
            stroke="#7f97ff"
            strokeWidth="1.2"
          />
        </g>
      ))}
      {/* Las dos teclas de la derecha: altas y angostas, en punta hacia
          arriba y hacia abajo, con el filo azul siguiendo la misma forma. */}
      <path
        d="M379 40 L379 85 Q379 87 377 87 L363 87 Q361 87 361 85 L361 59 Q361 57 362.3 55.4 L376 39.6 Q379 36 379 40 Z"
        fill="#4a535b"
        stroke="#3c4349"
        filter={TECLA}
      />
      <path
        d="M375.5 47.5 L375.5 83.5 L364.5 83.5 L364.5 60 Z"
        fill="none"
        stroke="#7f97ff"
        strokeWidth="1.3"
        strokeLinejoin="round"
      />
      <path
        d="M361 93 Q361 91 363 91 L377 91 Q379 91 379 93 L379 138 Q379 142 376 138.4 L362.3 121.6 Q361 120 361 118 Z"
        fill="#4a535b"
        stroke="#3c4349"
        filter={TECLA}
      />
      <path
        d="M364.5 94.5 L375.5 94.5 L375.5 131 L364.5 117.5 Z"
        fill="none"
        stroke="#7f97ff"
        strokeWidth="1.3"
        strokeLinejoin="round"
      />
      {TECLADO.map((t, i) => {
        const x = 385 + (i % 3) * 22.5;
        const y = 36 + Math.floor(i / 3) * 27.5;
        return (
          <g key={t}>
            <rect
              x={x}
              y={y}
              width="19.5"
              height="23.5"
              rx="4"
              fill="#5b646c"
              stroke="#40484f"
              filter={TECLA}
            />
            <text
              x={x + 9.75}
              y={y + 16}
              textAnchor="middle"
              className="fa-t-sans"
              fontSize="10"
              fontWeight="600"
              fill="#a9bbff"
            >
              {t}
            </text>
          </g>
        );
      })}
      <rect
        x="385"
        y="160"
        width="64.5"
        height="13"
        rx="2"
        fill="#1a1b1d"
        filter={HUNDIDO}
      />
      <text
        x="389.5"
        y="169.4"
        className="fa-t-sans"
        fontSize="7.6"
        fontWeight="600"
        fill="#e8e8e8"
      >
        {m.modelo}
        <tspan fontWeight="300"> {m.gas}</tspan>
      </text>
      <g transform="translate(250 174)">
        <circle cx="-30" cy="-4" r="5.5" fill={m.colorMarca} />
        <path
          d="M-32.5 -4a2.5 2.5 0 0 1 5 0M-34.6 -4a4.6 4.6 0 0 1 9.2 0"
          fill="none"
          stroke="#fff"
          strokeWidth="1"
        />
        <text
          x="-21"
          y="0"
          className="fa-t-sans"
          fontSize="12"
          fontWeight="600"
          fill="#f3f3f3"
          letterSpacing=".3"
        >
          {m.marca}
        </text>
      </g>
    </Svg>
  );
}

// ---- Teledyne T-Series (T100U) ----------------------------------------------
const pts = (a: number[][]) => a.map((p) => p.join(",")).join(" ");
const AZUL = "#2f5dcc";
const HUECO = "#2953bd";
const BORDE = "#21459f";
const BRILLO = "#5a83e6";
const TEXTO_AZUL = "#b7c5ea";

function Pieza({ p, hundida = false }: { p: number[][]; hundida?: boolean }) {
  return (
    <polygon
      points={pts(p)}
      fill={hundida ? HUECO : AZUL}
      stroke={BORDE}
      strokeWidth="1.5"
      strokeLinejoin="round"
      filter={hundida ? "url(#fa-hundido-azul)" : "url(#fa-relieve)"}
    />
  );
}
function Filo({ p }: { p: number[][] }) {
  return (
    <polyline
      points={pts(p)}
      fill="none"
      stroke={BRILLO}
      strokeWidth="1"
      opacity=".7"
    />
  );
}

export function ChasisTeledyne({ m }: { m: Teledyne }) {
  return (
    <Svg>
      {/* El dibujo es de 476×192: se estira apenas (1 % y 4 %) para llenar la caja. */}
      <g transform="scale(1.008403 1.041667) translate(-2 -4)">
        <rect x="2" y="4" width="476" height="192" rx="6" fill="#1c1e21" />
        <rect x="4.5" y="6.5" width="471" height="187" fill="#5d6065" />
        <Pieza
          p={[
            [5, 7.5],
            [78, 7.5],
            [110, 62],
            [110, 138],
            [78, 192.5],
            [5, 192.5],
          ]}
        />
        <Filo
          p={[
            [6, 8.5],
            [78, 8.5],
            [109, 62],
          ]}
        />
        <Pieza
          hundida
          p={[
            [56, 38],
            [76, 38],
            [94, 66],
            [94, 134],
            [76, 162],
            [56, 162],
          ]}
        />
        <Filo
          p={[
            [56, 39],
            [76, 39],
            [93, 66],
          ]}
        />
        <text x="16" y="183" className="fa-t-sans" fill={TEXTO_AZUL}>
          <tspan fontSize="12">T</tspan>
          <tspan fontSize="7.5" dx="3" letterSpacing=".8">
            SERIES
          </tspan>
        </text>
        <Pieza
          p={[
            [146, 7.5],
            [442, 7.5],
            [475, 62],
            [475, 138],
            [442, 192.5],
            [146, 192.5],
            [114, 138],
            [114, 62],
          ]}
        />
        <Filo
          p={[
            [115, 62],
            [146, 8.5],
            [442, 8.5],
            [474, 62],
          ]}
        />
        <g fill={TEXTO_AZUL}>
          <path d="M170 21 h16 l-8 4.5z" />
          <path d="M172.5 27 h11 l-5.5 3.5z" />
          <path d="M175 32 h6 l-3 3z" />
        </g>
        <text
          x="190"
          y="28"
          className="fa-t-sans"
          fontSize="10.5"
          fontWeight="700"
          fill={TEXTO_AZUL}
          letterSpacing=".6"
        >
          TELEDYNE
        </text>
        <text
          x="190"
          y="37"
          className="fa-t-sans"
          fontSize="7"
          fontWeight="600"
          fill={TEXTO_AZUL}
          letterSpacing=".3"
        >
          ADVANCED POLLUTION INSTRUMENTATION
        </text>
        <rect x="166" y="42" width="232" height="112" rx="2" fill="#141518" />
        <Pieza
          hundida
          p={[
            [136, 40],
            [158, 40],
            [158, 160],
            [136, 160],
            [124, 138],
            [124, 62],
          ]}
        />
        <Filo
          p={[
            [124, 62],
            [136, 41],
            [157, 41],
          ]}
        />
        {[80, 98].map((y) => (
          <g key={y}>
            <rect x="137" y={y} width="9" height="13" rx="1" fill="#101114" />
            <rect x="139" y={y + 2} width="5" height="3" fill="#6b6f75" />
          </g>
        ))}
        <path
          d="M135 128 h13 M148 128 l-3 -2 v4 z M139 128 l3 -4 h3 M141 128 l2 3 h3"
          stroke={TEXTO_AZUL}
          strokeWidth="1"
          fill="none"
        />
        <Pieza
          hundida
          p={[
            [404, 40],
            [426, 40],
            [438, 62],
            [438, 138],
            [426, 160],
            [404, 160],
          ]}
        />
        <Filo
          p={[
            [404, 41],
            [426, 41],
            [437, 62],
          ]}
        />
        <rect x="412" y="78" width="18" height="30" rx="1.5" fill="#101114" />
        <rect x="415" y="81" width="12" height="24" rx="1" fill="#222428" />
        <rect x="415" y="81" width="12" height="10" rx="1" fill="#2e3136" />
        <path d="M415.5 91.5 h11" stroke="#45494f" strokeWidth=".8" />
        <text
          x="421"
          y="89"
          textAnchor="middle"
          fontSize="5"
          fill="#d9dce1"
          className="fa-t-sans"
        >
          I
        </text>
        <text
          x="421"
          y="124"
          textAnchor="middle"
          className="fa-t-sans"
          fontSize="8"
          fill={TEXTO_AZUL}
        >
          I/O
        </text>
        <rect
          x="190"
          y="160"
          width="184"
          height="20"
          rx="8"
          fill={AZUL}
          stroke={BORDE}
          strokeWidth="1.5"
          filter="url(#fa-relieve)"
        />
        <path
          d="M198 161.6 h168"
          stroke={BRILLO}
          strokeWidth="1"
          opacity=".7"
        />
        <text
          x="282"
          y="173.5"
          textAnchor="middle"
          className="fa-t-sans"
          fontSize="6.8"
          fontWeight="600"
          fill={TEXTO_AZUL}
          letterSpacing=".5"
        >
          {m.etiqueta}
        </text>
      </g>
    </Svg>
  );
}

// ---- BAM 1020 (Spirant de Ecotech) ------------------------------------------
function TeclaBam({ x, y }: { x: number; y: number }) {
  return (
    <>
      <rect
        x={x}
        y={y}
        width="20"
        height="16"
        rx="2.5"
        fill="#3a8fd8"
        stroke="#2b6fae"
        filter={TECLA}
      />
      <rect
        x={x + 1.8}
        y={y + 1.8}
        width="16.4"
        height="12.4"
        rx="1.6"
        fill="none"
        stroke="#d3d9df"
        strokeWidth=".9"
      />
      <path d={`M${x + 7.4} ${y + 7} l2.6 -3.8 l2.6 3.8z`} fill="#d0202a" />
    </>
  );
}
function FlechaBam({ x, y, rot }: { x: number; y: number; rot: number }) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${rot})`}>
      <rect
        x="-8"
        y="-8"
        width="16"
        height="16"
        rx="2.5"
        fill="#c8102e"
        stroke="#8f0b20"
      />
      <rect
        x="-6.2"
        y="-6.2"
        width="12.4"
        height="12.4"
        rx="1.6"
        fill="none"
        stroke="#d3d9df"
        strokeWidth=".9"
      />
      <path d="M-4 3 L0 -3.8 L4 3z" fill="#fff" />
    </g>
  );
}

export function ChasisBam() {
  return (
    <Svg>
      {/* El dibujo es de 474×194: se estira apenas (1 % y 3 %) para llenar la caja. */}
      <g transform="scale(1.012658 1.030928) translate(-3 -3)">
        <rect
          x="3"
          y="3"
          width="474"
          height="194"
          rx="4"
          fill="#dfe2e4"
          stroke="#b9bdc1"
        />
        <path
          d="M9 10 V190"
          stroke="#b9bdc1"
          strokeWidth="2"
          strokeDasharray="6 3"
        />
        <rect
          x="18"
          y="12"
          width="444"
          height="178"
          rx="11"
          fill="#4b5359"
          filter={HUNDIDO}
        />
        <rect x="18" y="20" width="444" height="14" fill="#f1f2f3" />
        <circle cx="405" cy="27" r="4.5" fill="#2b6fae" />
        <text
          x="412"
          y="30.5"
          className="fa-t-sans"
          fontSize="10"
          fontWeight="600"
          fill="#2b6fae"
        >
          ecotech
        </text>
        <rect
          x="106"
          y="40"
          width="268"
          height="92"
          rx="2"
          fill="#2c3237"
          filter={HUNDIDO}
        />
        {[140, 200, 260, 320].map((x) => (
          <TeclaBam key={x} x={x} y={137} />
        ))}
        {/* La sombra va en el grupo para que caiga hacia el mismo lado en las
            cuatro flechas, aunque estén rotadas. */}
        <g filter={TECLA}>
          <FlechaBam x={412} y={68} rot={0} />
          <FlechaBam x={412} y={104} rot={180} />
          <FlechaBam x={394} y={86} rot={-90} />
          <FlechaBam x={430} y={86} rot={90} />
        </g>
        <text
          x="34"
          y="158"
          className="fa-t-sans"
          fontSize="12"
          fontWeight="600"
          fill="#f2f4f5"
        >
          Spirant BAM
        </text>
        <rect x="18" y="162" width="444" height="14" fill="#1e88d0" />
        <text
          x="34"
          y="171.9"
          className="fa-t-sans"
          fontSize="7"
          fontWeight="600"
          fill="#0f3d63"
          letterSpacing="1"
        >
          PARTICULATE MONITOR
        </text>
      </g>
    </Svg>
  );
}

// ---- Genérico: modelo sin frente propio, o lectura sin instrumento --------
export function ChasisGenerico({
  marca,
  titulo,
}: {
  marca: string;
  titulo: string;
}) {
  return (
    <Svg>
      <Orejas />
      <rect
        x="26"
        y="4"
        width="428"
        height="192"
        fill="#e3e6e8"
        stroke="#c4c8cc"
      />
      <text
        x="88"
        y="56"
        textAnchor="middle"
        className="fa-t-sans"
        fontSize="11"
        fill="#5a646c"
        letterSpacing="1"
      >
        {marca}
      </text>
      <text
        x="88"
        y="82"
        textAnchor="middle"
        className="fa-t-sans"
        fontSize="18"
        fontWeight="700"
        fill="#2f3840"
      >
        {titulo}
      </text>
      <rect
        x="160"
        y="14"
        width="278"
        height="142"
        rx="5"
        fill="#c6cace"
        stroke="#a7adb3"
        filter={HUNDIDO}
      />
    </Svg>
  );
}
