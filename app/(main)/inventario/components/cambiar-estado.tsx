"use client";

import { ArrowLeftRight, Loader2, Replace } from "lucide-react";
import { useCallback, useState } from "react";
import { toast } from "sonner";
import { BotonInactivo } from "@/components/boton-inactivo";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { faltante, requisitoInstante, requisitoMotivo } from "@/lib/faltante";
import {
  type CambioEstadoPedido,
  type CatalogoInventario,
  ESTADOS_SALIENTE,
  type EstadoElegible,
  type EstadoSaliente,
  type Instrumento,
  MOTIVO_MIN,
  type Sitio,
} from "@/lib/inventario/models";
import {
  ahoraBuenosAires,
  buenosAiresAIso,
  contaminanteInicial,
  contaminantesDelEquipo,
  estadosPosibles,
  formatearBuenosAires,
  nombreAparato,
  nombreEstado,
  ocupanteDelPuesto,
  pideContaminante,
  proveedorDelEquipo,
  sitioDelEquipo,
  sitiosParaEstado,
  textoEstado,
} from "@/lib/inventario/presentacion";
import type { Proveedor } from "@/lib/inventario/proveedores/models";
import { nombreEquipo } from "@/lib/revision/presentacion";
import { CampoInstante, CampoMotivo, CampoSitio } from "./campos";
import { enviarMovimiento } from "./enviar-movimiento";
import { CampoProveedor } from "./proveedores";
import { leer } from "./use-inventario";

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
 * La única acción que mueve un equipo (BAIRE-155): se elige el estado al que
 * pasa y, según el estado, la cabina y el contaminante (midiendo, a prueba),
 * la cabina (en uso, fuera de servicio) o el laboratorio o el service (en
 * mantenimiento). La base lo escribe como instalación, mudanza, retiro o
 * traslado (data V32). Si en ese puesto ya mide otro equipo, el mismo
 * formulario pregunta a qué estado pasa: es un recambio y se registra todo
 * junto. «Dar de baja» va aparte.
 *
 * Se llama «Cambiar ubicación o estado»: mudar un equipo también es esto, con
 * el mismo estado en otro sitio. En la tabla es un botón corto, «Cambiar», al
 * final de la fila junto a «Ver ficha» (`compacto`); en la ficha, con el nombre
 * entero.
 */
export default function CambiarEstado({
  instrumento,
  instrumentos,
  catalogo,
  onRegistrado,
  compacto = false,
  claseTexto,
}: {
  instrumento: Instrumento;
  /** Todos los equipos: con ellos se sabe quién mide en el puesto elegido. */
  instrumentos: Instrumento[];
  catalogo: CatalogoInventario;
  onRegistrado: () => void;
  /** Con el texto corto, para la fila de la tabla. */
  compacto?: boolean;
  /** Clases del texto del botón compacto: la tabla lo esconde si no entra. */
  claseTexto?: string;
}) {
  const [abierto, setAbierto] = useState(false);
  const [estado, setEstado] = useState<EstadoElegible | "">("");
  const [sitio, setSitio] = useState("");
  const [measurement, setMeasurement] = useState("");
  const [salienteEstado, setSalienteEstado] = useState<EstadoSaliente | "">("");
  const [salienteSitio, setSalienteSitio] = useState("");
  const [proveedor, setProveedor] = useState<number | null>(null);
  const [salienteProveedor, setSalienteProveedor] = useState<number | null>(
    null,
  );
  // Los proveedores se leen al abrir: la tabla de equipos no los necesita.
  const [proveedores, setProveedores] = useState<Proveedor[]>([]);
  const [instante, setInstante] = useState("");
  const [motivo, setMotivo] = useState("");
  const [enviando, setEnviando] = useState(false);

  const leerProveedores = useCallback(async () => {
    try {
      setProveedores(await leer<Proveedor[]>("/api/inventario/proveedores"));
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Error inesperado");
    }
  }, []);

  const estados = estadosPosibles(instrumento);
  if (estados.length === 0) return null;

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

  const iso = buenosAiresAIso(instante);
  const falta = faltante([
    [estado !== "", "Elegí el estado."],
    [sitio !== "", "Elegí dónde queda el equipo."],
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
    [!sinCambio, "Ya está así: elegí otro estado o lugar."],
    requisitoInstante(iso),
    requisitoMotivo(motivo, MOTIVO_MIN),
  ]);

  const abrir = (v: boolean) => {
    if (v) {
      setEstado("");
      setSitio("");
      setMeasurement(
        contaminanteInicial(
          instrumento.measurement,
          contaminantesDelEquipo(instrumento, catalogo),
        ),
      );
      setSalienteEstado("");
      setSalienteSitio("");
      setProveedor(null);
      setSalienteProveedor(null);
      setInstante(ahoraBuenosAires());
      leerProveedores();
      setMotivo("");
    }
    setAbierto(v);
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

  const registrar = async () => {
    if (estado === "") return;
    setEnviando(true);
    try {
      const pedido: CambioEstadoPedido = {
        tipo: "cambio_estado",
        instrument_id: instrumento.instrument_id,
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
                proveedor_id: salienteProveedorPedido
                  ? salienteProveedor
                  : null,
              }
            : null,
        instante: iso as string,
        motivo,
      };
      const id = await enviarMovimiento(pedido);
      const texto = textoEstado({ estado }, catalogo);
      toast.success(`Registrado: ${texto} (#${id})`);
      setAbierto(false);
      onRegistrado();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Error inesperado");
    } finally {
      setEnviando(false);
    }
  };

  const hoy = textoEstado(instrumento, catalogo);
  const sitioHoy = sitioDelEquipo(instrumento, catalogo);
  const proveedorHoy = proveedorDelEquipo(instrumento);
  const donde =
    sitioHoy && proveedorHoy ? `${sitioHoy}, con ${proveedorHoy}` : sitioHoy;

  return (
    <Dialog open={abierto} onOpenChange={abrir}>
      <DialogTrigger asChild>
        {compacto ? (
          <Button
            variant="ghost"
            size="sm"
            className="h-7 gap-1.5 px-2"
            title="Cambiar ubicación o estado"
            aria-label={`Cambiar ubicación o estado de ${nombreAparato(instrumento)}`}
          >
            <ArrowLeftRight />
            <span className={claseTexto}>Cambiar</span>
          </Button>
        ) : (
          <Button variant="ghost" size="sm">
            <ArrowLeftRight className="h-4 w-4" />
            Cambiar ubicación o estado
          </Button>
        )}
      </DialogTrigger>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>{nombreAparato(instrumento)}</DialogTitle>
          <DialogDescription>
            {hoy
              ? `Hoy: ${hoy}${donde ? ` en ${donde}` : ""}${
                  instrumento.estado_desde
                    ? `, desde ${formatearBuenosAires(instrumento.estado_desde)}`
                    : ""
                }.`
              : "Hoy no está ubicado: no tiene estado."}{" "}
            El estado va con su lugar: para mudarlo, se elige el mismo estado en
            otro sitio.
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-4 sm:grid-cols-2">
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
              <p className="text-xs text-muted-foreground">
                {elegido.descripcion}
              </p>
            )}
          </div>

          {estado !== "" && (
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
              onNuevo={leerProveedores}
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
            <fieldset className="grid gap-3 rounded-md border border-amber-700/30 bg-amber-50 p-3 sm:col-span-2 sm:grid-cols-2">
              <legend className="sr-only">Recambio</legend>
              <p className="flex gap-2 text-sm text-amber-950 sm:col-span-2">
                <Replace className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
                <span>
                  Ahí ya mide el <strong>{nombreAparato(ocupante)}</strong>
                  {ocupante.estado_desde &&
                    ` desde ${formatearBuenosAires(ocupante.estado_desde)}`}
                  . Es un recambio: indicar a qué estado pasa; se registran los
                  dos juntos.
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
                  onNuevo={leerProveedores}
                  obligatorio={salienteProveedorPedido === "obligatorio"}
                  sinDato="Ninguno"
                />
              )}
            </fieldset>
          )}

          <CampoInstante
            id="estado-instante"
            valor={instante}
            onCambio={setInstante}
          />
          <p className="self-end text-xs text-muted-foreground">
            Los movimientos de un equipo van en orden: no se registra uno
            anterior al último. Si el instante es pasado, los minutos desde
            entonces se recalculan solos.
          </p>
          <CampoMotivo
            id="estado-motivo"
            valor={motivo}
            onCambio={setMotivo}
            ayuda="Qué pasó y cómo se sabe: qué falla, qué se verificó, por qué entra (al menos 10 caracteres)"
          />
          {sinCambio && (
            <p className="text-sm text-muted-foreground sm:col-span-2">
              Ya está así: elegir otro estado o lugar.
            </p>
          )}
        </div>
        <DialogFooter>
          <BotonInactivo
            onClick={registrar}
            disabled={enviando}
            motivoInactivo={falta}
          >
            {enviando && <Loader2 className="h-4 w-4 animate-spin" />}
            Registrar
          </BotonInactivo>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
