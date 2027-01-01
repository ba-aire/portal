"use client";

import { Replace } from "lucide-react";
import { useState } from "react";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { Requisito } from "@/lib/faltante";
import {
  type CambioEstadoPedido,
  type CatalogoInventario,
  ESTADOS_SALIENTE,
  type EstadoElegible,
  type EstadoSaliente,
  type Instrumento,
  type MovimientoPedido,
  type Sitio,
} from "@/lib/inventario/models";
import {
  contaminanteInicial,
  contaminantesDelEquipo,
  estadosPosibles,
  formatearBuenosAires,
  nombreAparato,
  nombreEstado,
  ocupanteDelPuesto,
  pideContaminante,
  sitiosParaEstado,
} from "@/lib/inventario/presentacion";
import type { Proveedor } from "@/lib/inventario/proveedores/models";
import { nombreEquipo } from "@/lib/revision/presentacion";
import { CampoHuesped, equiposParaBomba } from "./campo-huesped";
import { CampoSitio } from "./campos";
import { CampoProveedor } from "./proveedores";

/**
 * En mantenimiento, quién lo atiende (data V32): en el service externo hay que
 * decirlo; en el laboratorio, solo si lo atiende un proveedor. En los demás
 * sitios no va.
 */
function pideProveedor(sitio: Sitio | undefined) {
  if (sitio?.tipo === "service_externo") return "obligatorio";
  if (sitio?.tipo === "laboratorio") return "optativo";
  return null;
}

/** La etiqueta del sitio según el estado: dónde mide, dónde queda, a dónde va. */
const ETIQUETA_SITIO: Record<EstadoElegible, string> = {
  midiendo: "Estación",
  en_prueba: "Estación",
  en_uso: "Estación",
  fuera_de_servicio: "En qué estación queda",
  en_mantenimiento: "A dónde va",
};

/**
 * A qué estado y lugar pasa un equipo: lo elegido, lo que falta y la parte del
 * pedido que lo dice. El estado va con su lugar: mudarlo es el mismo estado en
 * otro sitio. Según el estado se pide la cabina y el contaminante (midiendo, a
 * prueba), la cabina (en uso, fuera de servicio) o el laboratorio o el service
 * (en mantenimiento), con su proveedor. Si en ese puesto ya mide otro equipo es
 * un recambio, y se dice también a dónde pasa ese (data V32). Una bomba en uso
 * se monta en un equipo que mide, y la base la mueve con él (data V34).
 */
export function useDestino(
  instrumento: Instrumento,
  instrumentos: Instrumento[],
  catalogo: CatalogoInventario,
) {
  const [estado, setEstado] = useState<EstadoElegible | "">("");
  const [sitio, setSitio] = useState("");
  const [measurement, setMeasurement] = useState("");
  const [salienteEstado, setSalienteEstado] = useState<EstadoSaliente | "">("");
  const [salienteSitio, setSalienteSitio] = useState("");
  const [proveedor, setProveedor] = useState<number | null>(null);
  const [salienteProveedor, setSalienteProveedor] = useState<number | null>(
    null,
  );
  const [huesped, setHuesped] = useState("");

  const estados = estadosPosibles(instrumento);

  const sitios = estado
    ? sitiosParaEstado(estado, catalogo.sitios, instrumento)
    : [];
  const conContaminante = estado !== "" && pideContaminante(estado);
  // Lo que mide su modelo: con uno solo, no se pregunta.
  const contaminantes = contaminantesDelEquipo(instrumento, catalogo);
  const elegido = catalogo.estados.find((e) => e.estado === estado);
  const station = catalogo.sitios.find(
    (s) => s.sitio_code === sitio,
  )?.station_code;
  // Un recambio: pasa a medir donde ya mide otro.
  const ocupante =
    estado === "midiendo"
      ? ocupanteDelPuesto(
          instrumentos,
          station ?? null,
          measurement || null,
          instrumento.instrument_id,
        )
      : null;
  const sitiosSaliente = sitiosParaEstado("en_mantenimiento", catalogo.sitios);
  // El proveedor que lo tiene hoy: la base lo da solo en mantenimiento.
  const proveedorIdHoy =
    instrumento.estado === "en_mantenimiento" ? instrumento.proveedor_id : null;
  const buscarSitio = (c: string) =>
    catalogo.sitios.find((s) => s.sitio_code === c);
  const proveedorPedido =
    estado === "en_mantenimiento" ? pideProveedor(buscarSitio(sitio)) : null;
  const salienteProveedorPedido =
    ocupante && salienteEstado === "en_mantenimiento"
      ? pideProveedor(buscarSitio(salienteSitio))
      : null;
  const salienteCompleto =
    !ocupante ||
    (salienteEstado !== "" &&
      (salienteEstado !== "en_mantenimiento" || salienteSitio !== "") &&
      (salienteProveedorPedido !== "obligatorio" ||
        salienteProveedor !== null));
  // Pasar al mismo estado en el mismo lugar (y, en mantenimiento, con el mismo
  // proveedor) no es un cambio.
  const sinCambio =
    estado === instrumento.estado &&
    sitio === instrumento.sitio_code &&
    (!conContaminante || measurement === instrumento.measurement) &&
    (estado !== "en_mantenimiento" ||
      (proveedorPedido ? proveedor : null) === proveedorIdHoy);

  // Una bomba en uso se monta en un equipo: no se elige estación.
  const esBomba = instrumento.clase === "bomba";
  const montaje = esBomba && estado === "en_uso";
  const huespedes = montaje
    ? equiposParaBomba(instrumentos, catalogo, instrumento)
    : [];
  const mismoHuesped =
    montaje && huesped !== "" && Number(huesped) === instrumento.montado_en_id;

  const reiniciar = () => {
    setEstado("");
    setSitio("");
    setMeasurement(contaminanteInicial(instrumento.measurement, contaminantes));
    setSalienteEstado("");
    setSalienteSitio("");
    setProveedor(null);
    setSalienteProveedor(null);
    setHuesped(
      instrumento.montado_en_id ? String(instrumento.montado_en_id) : "",
    );
  };

  // Al elegir el estado, la estación en que está queda elegida si el estado la
  // admite: lo común es cambiar el estado sin moverlo de estación. En
  // mantenimiento, también su proveedor: lo común es que siga con el mismo.
  const elegirEstado = (e: EstadoElegible) => {
    setEstado(e);
    setProveedor(e === "en_mantenimiento" ? proveedorIdHoy : null);
    const opciones = sitiosParaEstado(e, catalogo.sitios, instrumento);
    setSitio(
      opciones.some((s) => s.sitio_code === instrumento.sitio_code)
        ? (instrumento.sitio_code as string)
        : "",
    );
  };

  const requisitos: Requisito[] = [
    [estado !== "", "Elegí el estado."],
    [!montaje || huesped !== "", "Elegí el equipo donde se monta la bomba."],
    [!mismoHuesped, "Ya está montada ahí: elegí otro equipo."],
    [montaje || sitio !== "", "Elegí dónde queda el equipo."],
    [!conContaminante || measurement !== "", "Elegí el contaminante."],
    [
      proveedorPedido !== "obligatorio" || proveedor !== null,
      "Elegí el proveedor que lo tiene: en el service externo es obligatorio.",
    ],
    [
      !ocupante || salienteEstado !== "",
      "Elegí a qué estado pasa el equipo que deja el puesto.",
    ],
    [
      !ocupante ||
        salienteEstado !== "en_mantenimiento" ||
        salienteSitio !== "",
      "Elegí a dónde va el equipo que deja el puesto.",
    ],
    [
      salienteCompleto,
      "Elegí el proveedor que tiene al equipo que deja el puesto.",
    ],
    [montaje || !sinCambio, "Ya está así: elegí otro estado o lugar."],
  ];

  /** La parte del pedido que dice a dónde pasa; null si falta el estado. */
  const pedido = ():
    | Pick<
        Extract<MovimientoPedido, { tipo: "montar_bomba" }>,
        "tipo" | "equipo_id"
      >
    | Pick<
        CambioEstadoPedido,
        | "tipo"
        | "estado"
        | "sitio"
        | "measurement"
        | "proveedor_id"
        | "saliente"
      >
    | null => {
    if (estado === "") return null;
    if (montaje) return { tipo: "montar_bomba", equipo_id: Number(huesped) };
    return {
      tipo: "cambio_estado",
      estado,
      sitio,
      measurement: conContaminante ? measurement : null,
      proveedor_id: proveedorPedido ? proveedor : null,
      saliente:
        ocupante && salienteEstado !== ""
          ? {
              estado: salienteEstado,
              sitio:
                salienteEstado === "en_mantenimiento" ? salienteSitio : null,
              proveedor_id: salienteProveedorPedido ? salienteProveedor : null,
            }
          : null,
    };
  };

  return {
    estado,
    elegirEstado,
    estados,
    elegido,
    sitio,
    setSitio,
    sitios,
    measurement,
    setMeasurement,
    conContaminante,
    contaminantes,
    proveedor,
    setProveedor,
    proveedorPedido,
    ocupante,
    salienteEstado,
    setSalienteEstado,
    salienteSitio,
    setSalienteSitio,
    sitiosSaliente,
    salienteProveedor,
    setSalienteProveedor,
    salienteProveedorPedido,
    montaje,
    huesped,
    setHuesped,
    huespedes,
    sinCambio,
    requisitos,
    reiniciar,
    pedido,
    /** El lugar elegido, para la frase de lo que se registra. */
    lugar: montaje ? "" : (buscarSitio(sitio)?.nombre ?? ""),
  };
}

export function CamposDestino({
  destino,
  instrumento,
  catalogo,
  proveedores,
  onProveedorNuevo,
}: {
  destino: ReturnType<typeof useDestino>;
  instrumento: Instrumento;
  catalogo: CatalogoInventario;
  proveedores: Proveedor[];
  onProveedorNuevo: () => void;
}) {
  const {
    estado,
    elegirEstado,
    estados,
    elegido,
    sitio,
    setSitio,
    sitios,
    measurement,
    setMeasurement,
    conContaminante,
    contaminantes,
    proveedor,
    setProveedor,
    proveedorPedido,
    ocupante,
    salienteEstado,
    setSalienteEstado,
    salienteSitio,
    setSalienteSitio,
    sitiosSaliente,
    salienteProveedor,
    setSalienteProveedor,
    salienteProveedorPedido,
    montaje,
    huesped,
    setHuesped,
    huespedes,
    sinCambio,
  } = destino;
  return (
    <>
      <div className="grid gap-1.5 sm:col-span-2">
        <Label htmlFor="estado-nuevo">Estado</Label>
        <Select
          value={estado}
          onValueChange={(v) => elegirEstado(v as EstadoElegible)}
        >
          <SelectTrigger id="estado-nuevo">
            <SelectValue placeholder="Elegir el estado" />
          </SelectTrigger>
          <SelectContent>
            {estados.map((e) => (
              <SelectItem key={e} value={e}>
                {nombreEstado(e, catalogo)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {elegido && (
          <p className="text-xs text-muted-foreground">{elegido.descripcion}</p>
        )}
      </div>

      {montaje && (
        <CampoHuesped
          equipos={huespedes}
          valor={huesped}
          onCambio={setHuesped}
          bomba={instrumento}
        />
      )}
      {estado !== "" && !montaje && (
        <CampoSitio
          id="estado-sitio"
          etiqueta={ETIQUETA_SITIO[estado]}
          sitios={sitios}
          valor={sitio}
          onCambio={setSitio}
        />
      )}
      {proveedorPedido && (
        <CampoProveedor
          id="estado-proveedor"
          etiqueta={
            proveedorPedido === "obligatorio"
              ? "Proveedor que lo atiende"
              : "Proveedor que lo atiende (si hay)"
          }
          proveedores={proveedores}
          rubro="mantenimiento"
          valor={proveedor}
          onCambio={setProveedor}
          onNuevo={onProveedorNuevo}
          obligatorio={proveedorPedido === "obligatorio"}
          sinDato="Ninguno"
        />
      )}
      {conContaminante && contaminantes.length > 1 && (
        <div className="grid gap-1.5">
          <Label htmlFor="estado-contaminante">Contaminante</Label>
          <Select value={measurement} onValueChange={setMeasurement}>
            <SelectTrigger id="estado-contaminante">
              <SelectValue placeholder="Elegir" />
            </SelectTrigger>
            <SelectContent>
              {contaminantes.map((m) => (
                <SelectItem key={m} value={m}>
                  {nombreEquipo(m)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      )}

      {ocupante && (
        <fieldset className="grid gap-3 rounded-md border border-aviso-borde bg-aviso-suave p-3 sm:col-span-2 sm:grid-cols-2">
          <legend className="sr-only">Recambio</legend>
          <p className="flex gap-2 text-sm text-aviso-fuerte sm:col-span-2">
            <Replace className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
            <span>
              Ahí ya mide el <strong>{nombreAparato(ocupante)}</strong>
              {ocupante.estado_desde &&
                ` desde ${formatearBuenosAires(ocupante.estado_desde)}`}
              . Es un recambio: indicar a qué estado pasa; se registran los dos
              juntos.
            </span>
          </p>
          <div className="grid gap-1.5">
            <Label htmlFor="estado-saliente">El que sale pasa a</Label>
            <Select
              value={salienteEstado}
              onValueChange={(v) => setSalienteEstado(v as EstadoSaliente)}
            >
              <SelectTrigger id="estado-saliente" className="bg-white">
                <SelectValue placeholder="Elegir el estado" />
              </SelectTrigger>
              <SelectContent>
                {ESTADOS_SALIENTE.map((e) => (
                  <SelectItem key={e} value={e}>
                    {nombreEstado(e, catalogo)}
                    {e !== "en_mantenimiento" && " (en la misma estación)"}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          {salienteEstado === "en_mantenimiento" && (
            <CampoSitio
              id="estado-saliente-sitio"
              etiqueta="A dónde va"
              sitios={sitiosSaliente}
              valor={salienteSitio}
              onCambio={setSalienteSitio}
            />
          )}
          {salienteProveedorPedido && (
            <CampoProveedor
              id="estado-saliente-proveedor"
              etiqueta={
                salienteProveedorPedido === "obligatorio"
                  ? "Proveedor que lo atiende"
                  : "Proveedor que lo atiende (si hay)"
              }
              proveedores={proveedores}
              rubro="mantenimiento"
              valor={salienteProveedor}
              onCambio={setSalienteProveedor}
              onNuevo={onProveedorNuevo}
              obligatorio={salienteProveedorPedido === "obligatorio"}
              sinDato="Ninguno"
            />
          )}
        </fieldset>
      )}

      {sinCambio && !montaje && (
        <p className="text-sm text-muted-foreground sm:col-span-2">
          Ya está así: elegir otro estado o lugar.
        </p>
      )}
    </>
  );
}
