import {
  Database,
  FileChartLine,
  HouseWifi,
  MapPinned,
  Warehouse,
  Wrench,
} from "lucide-react";
import { CODIGOS_ESTACION, ESTACIONES, urlEstacion } from "@/lib/estaciones";

// El menú lateral: un ítem por módulo (BAIRE-118). Los que tienen varias
// pantallas (Estaciones, Datos) se despliegan en subítems; Reportes e
// Inventario son un solo ítem, y las vistas del inventario son pestañas dentro
// de su página.

// ICA = índice de calidad del aire. Es un mapa: lleva el ícono del mapa, y
// Estaciones el de una cabina que transmite (el viento, que tenía, se lee como
// meteorología).
export const ica = [
  {
    title: "ICA",
    url: "/ica",
    icon: MapPinned,
  },
];

export const estaciones = {
  title: "Estaciones",
  icon: HouseWifi,
  url: "/estaciones",
  // Una por estación, en el orden de lib/estaciones.ts.
  items: CODIGOS_ESTACION.map((codigo) => ({
    title: ESTACIONES[codigo].nombre,
    url: urlEstacion(codigo),
  })),
};

// Los datos medidos, en el orden en que se trabajan. Los ítems son lugares, no
// acciones: van como sustantivos (Descargas en plural, como fue siempre:
// BAIRE-143), y cada uno se llama igual que el título de su página y su miga (los verbos quedan para los
// botones: "Nueva carga", "Descargar"). Las urls son las de siempre
// (/datos/contaminante, /cargas, /descargas): cambian los nombres, no las rutas.
// - Explorador: series en gráfico y tabla (el nombre que usan las herramientas
//   de datos: Grafana, OpenAQ). "Consulta" y "Gráficos" no cerraban.
// - Carga manual: promedios horarios ya validados (cortes de telemetría). La
//   ven todos; cargar y anular, un EDITOR o un ADMIN.
// - Validación: revisión manual (invalidar minutos, reincorporar alarmas o
//   mantenimiento). La ven todos; registrar y anular, un EDITOR o un ADMIN.
export const datos = {
  title: "Datos",
  icon: Database,
  url: "/datos",
  items: [
    { title: "Explorador", url: "/datos/contaminante" },
    { title: "Carga manual", url: "/cargas" },
    { title: "Validación", url: "/validacion" },
    { title: "Descargas", url: "/descargas" },
  ],
};

export const reportes = [
  {
    title: "Reportes",
    url: "/reportes",
    icon: FileChartLine,
  },
];

// El inventario (data V22, ADR 0018 y 0019 de infra): dónde está cada equipo,
// qué hay en cada cabina y la bitácora de movimientos. Un solo ítem, marcado en
// todas sus pantallas (equipos, fichas, movimientos). Lo ven
// todos; dar de alta, mover y anular, un EDITOR o un ADMIN.
export const inventario = [
  {
    title: "Inventario",
    url: "/inventario",
    icon: Warehouse,
    subrutas: true,
  },
];

// El mantenimiento (data V34, ADR 0019): lo que se le hace a cada equipo y a
// cada estación, qué está en el service y los repuestos que se usaron. Un solo
// ítem, debajo de Inventario, con sus pestañas (En service, Registro) y sus
// fichas. Lo ven todos; registrar, cerrar y anular, un EDITOR o un ADMIN.
export const mantenimiento = [
  {
    title: "Mantenimiento",
    url: "/mantenimiento",
    icon: Wrench,
    subrutas: true,
  },
];
