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
import { leer } from "@/hooks/useLectura";
import { faltante, requisitoInstante, requisitoMotivo } from "@/lib/faltante";
import {
  type CambioEstadoPedido,
  type CatalogoInventario,
  DESCRIPCION_MIN,
  ESTADOS_SALIENTE,
  type EstadoElegible,
  type EstadoSaliente,
  type Instrumento,
  MOTIVO_MIN,
  type MovimientoPedido,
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
  sitiosActivos,
  sitiosParaEstado,
  textoEstado,
} from "@/lib/inventario/presentacion";
import type { Proveedor } from "@/lib/inventario/proveedores/models";
import type { Repuesto } from "@/lib/inventario/repuestos/models";
import type { MantenimientoConAsientos } from "@/lib/mantenimiento/models";
import {
  faltaResolver,
  lineasDeResolucion,
  pendientesDe,
  resolucionInicial,
} from "@/lib/mantenimiento/presentacion";
import { nombreEquipo } from "@/lib/revision/presentacion";
import {
  aLineas,
  faltaEnFilas,
} from "../../mantenimiento/components/lineas-repuestos";
import { CampoInstante, CampoMotivo, CampoSitio } from "./campos";
import { enviarMovimiento } from "./enviar-movimiento";
import {
  CampoHuesped,
  equiposParaBomba,
  type Salida,
  SeccionSalida,
  SeccionVuelta,
  salidaInicial,
  type Vuelta,
} from "./mantenimiento-del-movimiento";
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
 * La única acción que mueve un equipo (BAIRE-155): se elige el estado al que
 * pasa y, según el estado, la cabina y el contaminante (midiendo, a prueba),
 * la cabina (en uso, fuera de servicio) o el laboratorio o el service (en
 * mantenimiento). La base lo escribe como instalación, mudanza, retiro o
 * traslado (data V32). Si en ese puesto ya mide otro equipo, el mismo
 * formulario pregunta a qué estado pasa: es un recambio y se registra todo
 * junto. «Dar de baja» va aparte.
 *
 * Con el mantenimiento (data V34): pasar a mantenimiento abre uno, con su tipo,
 * su falla y los repuestos que se lleva el service; volver lo cierra, con el
 * trabajo y lo que pasó con lo llevado. Todo en la misma transacción que el
 * movimiento. Una bomba no se instala: pasa a «En uso» montada en un equipo
 * que mide, y la base la mueve con él.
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
  // El mantenimiento: el que abre la salida, o el abierto que cierra la vuelta.
  const [salida, setSalida] = useState<Salida>(salidaInicial);
  const [vuelta, setVuelta] = useState<Vuelta>({
    cerrar: true,
    trabajo: "",
    realizadoPor: "",
    resolucion: {},
  });
  const [abiertoHoy, setAbiertoHoy] = useState<MantenimientoConAsientos | null>(
    null,
  );
  const [repuestos, setRepuestos] = useState<Repuesto[]>([]);
  const [huesped, setHuesped] = useState("");

  const leerProveedores = useCallback(async () => {
    try {
      setProveedores(await leer<Proveedor[]>("/api/inventario/proveedores"));
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Error inesperado");
    }
  }, []);

  // El mantenimiento abierto, con lo que se llevó; y el catálogo de
  // repuestos, para los que se lleva una salida.
  const leerMantenimiento = useCallback(async (id: number | null) => {
    setAbiertoHoy(null);
    try {
      const [r, m] = await Promise.all([
        leer<Repuesto[]>("/api/inventario/repuestos"),
        id === null
          ? Promise.resolve(null)
          : leer<MantenimientoConAsientos>(`/api/mantenimiento/${id}`),
      ]);
      setRepuestos(r);
      if (m) {
        setAbiertoHoy(m);
        setVuelta({
          cerrar: true,
          trabajo: "",
          realizadoPor: m.proveedor ?? m.realizado_por ?? "",
          resolucion: resolucionInicial(pendientesDe(m.repuestos), ""),
        });
      }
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

  // Una bomba en uso se monta en un equipo: no se elige estación.
  const esBomba = instrumento.clase === "bomba";
  const montaje = esBomba && estado === "en_uso";
  const huespedes = montaje
    ? equiposParaBomba(instrumentos, catalogo, instrumento)
    : [];
  const mismoHuesped =
    montaje && huesped !== "" && Number(huesped) === instrumento.montado_en_id;
  // Pasa a mantenimiento sin uno abierto: la salida lo abre. Con uno abierto
  // (del laboratorio al service, o cambia el proveedor) sigue el mismo.
  const abiertoId = instrumento.mantenimiento_abierto_id;
  const conSalida =
    estado === "en_mantenimiento" && abiertoId === null && salida.abrir;
  const conVuelta =
    estado !== "" &&
    estado !== "en_mantenimiento" &&
    abiertoId !== null &&
    vuelta.cerrar;
  const pendientes = abiertoHoy ? pendientesDe(abiertoHoy.repuestos) : [];
  // Con el mantenimiento que abre, el motivo puede quedar vacío: va lo que
  // falla (no se escribe dos veces lo mismo).
  const motivoEfectivo =
    motivo.trim() || (conSalida ? salida.descripcion.trim() : "");

  const iso = buenosAiresAIso(instante);
  const falta = faltante([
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
    [!conSalida || salida.tipo !== "", "Elegí el tipo de mantenimiento."],
    [
      !conSalida || salida.descripcion.trim().length >= DESCRIPCION_MIN,
      `Escribí qué falla o qué se le hace: al menos ${DESCRIPCION_MIN} caracteres.`,
    ],
    [
      !conSalida || faltaEnFilas(salida.filas) === null,
      faltaEnFilas(salida.filas) ?? "",
    ],
    [
      !conVuelta || abiertoHoy !== null,
      "Esperá: se está leyendo el mantenimiento abierto.",
    ],
    [
      !conVuelta || faltaResolver(pendientes, vuelta.resolucion) === null,
      faltaResolver(pendientes, vuelta.resolucion) ?? "",
    ],
    requisitoInstante(iso),
    requisitoMotivo(motivoEfectivo, MOTIVO_MIN),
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
      setSalida(salidaInicial());
      setHuesped(
        instrumento.montado_en_id ? String(instrumento.montado_en_id) : "",
      );
      leerMantenimiento(instrumento.mantenimiento_abierto_id);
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
      if (montaje) {
        const pedido: MovimientoPedido = {
          tipo: "montar_bomba",
          instrument_id: instrumento.instrument_id,
          equipo_id: Number(huesped),
          instante: iso as string,
          motivo: motivoEfectivo,
        };
        const id = await enviarMovimiento(pedido);
        const equipo = huespedes.find(
          (i) => String(i.instrument_id) === huesped,
        );
        toast.success(
          `Registrado: montada en ${equipo ? nombreAparato(equipo) : "el equipo"} (#${id})`,
        );
        setAbierto(false);
        onRegistrado();
        return;
      }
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
        mantenimiento:
          conSalida && salida.tipo !== ""
            ? {
                tipo: salida.tipo,
                descripcion: salida.descripcion,
                remito: salida.remito,
                repuestos: aLineas(salida.filas),
              }
            : null,
        cierre:
          conVuelta && abiertoHoy
            ? {
                mantenimiento_id: abiertoHoy.mantenimiento_id,
                trabajo: vuelta.trabajo,
                realizado_por: vuelta.realizadoPor,
                repuestos: lineasDeResolucion(
                  pendientes,
                  vuelta.resolucion,
                  abiertoHoy.sitio_code,
                ),
              }
            : null,
        instante: iso as string,
        motivo: motivoEfectivo,
      };
      const id = await enviarMovimiento(pedido);
      const texto = textoEstado({ estado }, catalogo);
      toast.success(
        `Registrado: ${texto} (#${id})${
          conSalida ? ", con su mantenimiento" : ""
        }${conVuelta && abiertoHoy ? `; mantenimiento #${abiertoHoy.mantenimiento_id} cerrado` : ""}`,
      );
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
      <DialogContent className="max-h-[92svh] overflow-y-auto sm:max-w-xl">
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
            <fieldset className="grid gap-3 rounded-md border border-aviso-borde bg-aviso-suave p-3 sm:col-span-2 sm:grid-cols-2">
              <legend className="sr-only">Recambio</legend>
              <p className="flex gap-2 text-sm text-aviso-fuerte sm:col-span-2">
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

          {estado === "en_mantenimiento" && abiertoId === null && (
            <SeccionSalida
              valor={salida}
              onCambio={setSalida}
              catalogo={catalogo}
              repuestos={repuestos}
              sitios={sitiosActivos(catalogo.sitios)}
              sitioDestino={sitio}
            />
          )}
          {estado === "en_mantenimiento" && abiertoId !== null && (
            <p className="text-sm text-muted-foreground sm:col-span-2">
              Sigue el mantenimiento #{abiertoId}, que ya está abierto.
            </p>
          )}
          {estado !== "" &&
            estado !== "en_mantenimiento" &&
            abiertoId !== null && (
              <SeccionVuelta
                valor={vuelta}
                onCambio={setVuelta}
                mantenimiento={abiertoHoy}
                sitios={sitiosActivos(catalogo.sitios)}
              />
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
            ayuda={
              conSalida
                ? "Si lo dejás vacío, va lo que falla o lo que se le hace"
                : "Qué pasó y cómo se sabe: qué falla, qué se verificó, por qué entra (al menos 10 caracteres)"
            }
          />
          {sinCambio && !montaje && (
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
