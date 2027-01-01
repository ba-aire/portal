"use client";

import { ChevronDown, ClipboardPlus, Loader2 } from "lucide-react";
import { type ReactNode, useCallback, useState } from "react";
import { toast } from "sonner";
import { BotonInactivo } from "@/components/boton-inactivo";
import { BotonPrincipal } from "@/components/boton-principal";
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
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { leer } from "@/hooks/useLectura";
import { faltante, requisitoInstante } from "@/lib/faltante";
import type { Cilindro } from "@/lib/inventario/cilindros/models";
import {
  type Eleccion,
  noVaJunto,
  queSeRegistra,
  textoRegistro,
} from "@/lib/inventario/intervencion";
import {
  ACCION_EQUIPO,
  type AccionRepuesto,
  type CatalogoInventario,
  type Instrumento,
  MOTIVO_MAX,
  MOTIVO_MIN,
  type SalidaPedido,
  type TipoMantenimiento,
} from "@/lib/inventario/models";
import {
  ahoraBuenosAires,
  buenosAiresAIso,
  formatearBuenosAires,
  nombreAparato,
  nombreEstado,
  proveedorDelEquipo,
  sitioDelEquipo,
  sitiosActivos,
  textoEstado,
} from "@/lib/inventario/presentacion";
import type { Proveedor } from "@/lib/inventario/proveedores/models";
import type { Repuesto } from "@/lib/inventario/repuestos/models";
import type {
  CerrarPedido,
  MantenimientoConAsientos,
  RegistrarPedido,
} from "@/lib/mantenimiento/models";
import {
  faltaResolver,
  lineasDeResolucion,
  pendientesDe,
  type Resolucion,
  resolucionInicial,
} from "@/lib/mantenimiento/presentacion";
import { cn } from "@/lib/utils";
import {
  CampoPatrones,
  type Patrones,
  SIN_PATRONES,
} from "../../mantenimiento/components/campo-patrones";
import {
  aLineas,
  type FilaRepuesto,
  faltaEnFilas,
  LineasRepuestos,
} from "../../mantenimiento/components/lineas-repuestos";
import { ResolucionPendientes } from "../../mantenimiento/components/resolucion-pendientes";
import { CampoFin, CampoInstante } from "./campos";
import { CamposDestino, useDestino } from "./campos-destino";
import { enviar, enviarMovimiento } from "./enviar-movimiento";
import { CampoProveedor } from "./proveedores";

/** Una opción de un grupo: el botón de radio con su borde, entero clickeable. */
function Opcion({
  grupo,
  elegida,
  onElegir,
  className,
  children,
}: {
  grupo: string;
  elegida: boolean;
  onElegir: () => void;
  className?: string;
  children: ReactNode;
}) {
  return (
    <label
      className={cn(
        "flex cursor-pointer items-center gap-2 rounded-md border px-3 py-2 text-sm has-focus-visible:ring-2 has-focus-visible:ring-primary has-focus-visible:ring-offset-1",
        elegida
          ? "border-primary bg-primary/[0.05] font-medium text-primary"
          : "border-input bg-white",
        className,
      )}
    >
      <input
        type="radio"
        name={grupo}
        checked={elegida}
        onChange={onElegir}
        className="shrink-0 accent-primary outline-none"
      />
      <span className="min-w-0">{children}</span>
    </label>
  );
}

/**
 * La única acción que registra algo de un equipo (BAIRE-190). Reemplaza a
 * dos botones, el del mantenimiento y «Cambiar ubicación o estado»: un mantenimiento
 * puede no cambiar nada (un chequeo de span) o sacar al equipo de la estación,
 * y un cambio casi siempre tiene un mantenimiento detrás. Es un hecho con UNA
 * nota, que va de motivo del movimiento y de descripción del mantenimiento.
 *
 * Se elige qué mantenimiento fue (un tipo, el cierre del abierto, o ninguno),
 * se escribe la nota, cuándo, y cómo queda el equipo: igual, o cambia. De ahí
 * sale qué se le pide a la base (`queSeRegistra`), en una sola transacción. Lo
 * que no siempre hace falta (patrones, repuestos, quién, remito) va plegado.
 */
export default function RegistrarIntervencion({
  instrumento,
  instrumentos,
  catalogo,
  onRegistrado,
  compacto = false,
  vuelta = false,
  claseTexto,
}: {
  instrumento: Instrumento;
  /** Todos los equipos: quién mide en el puesto elegido, y los calibradores. */
  instrumentos: Instrumento[];
  catalogo: CatalogoInventario;
  onRegistrado: () => void;
  /** Con el texto corto, «Registrar», para la fila de una tabla. */
  compacto?: boolean;
  /**
   * En «En service», donde lo que se registra es que el equipo vuelve: el botón
   * lo dice y el formulario abre con el cambio elegido.
   */
  vuelta?: boolean;
  /** Clases del texto del botón compacto: la tabla lo esconde si no entra. */
  claseTexto?: string;
}) {
  const abiertoId = instrumento.mantenimiento_abierto_id;
  // Sin ubicar no se le registra un mantenimiento: se registra donde estaba.
  const ubicado = instrumento.sitio_code !== null;

  const [abierto, setAbierto] = useState(false);
  const [eleccion, setEleccion] = useState<Eleccion>("");
  const [nota, setNota] = useState("");
  const [inicio, setInicio] = useState("");
  const [fin, setFin] = useState("");
  const [terminado, setTerminado] = useState(true);
  const [elegioCambiar, setCambia] = useState(false);
  const [detalle, setDetalle] = useState(false);
  const [realizadoPor, setRealizadoPor] = useState("");
  const [remito, setRemito] = useState("");
  const [proveedor, setProveedor] = useState<number | null>(null);
  const [patrones, setPatrones] = useState<Patrones>(SIN_PATRONES);
  const [filas, setFilas] = useState<FilaRepuesto[]>([]);
  const [resolucion, setResolucion] = useState<
    Record<number, Resolucion | undefined>
  >({});
  const [enviando, setEnviando] = useState(false);
  // Lo que se lee al abrir: la tabla de equipos no lo necesita.
  const [proveedores, setProveedores] = useState<Proveedor[]>([]);
  const [repuestos, setRepuestos] = useState<Repuesto[]>([]);
  const [cilindros, setCilindros] = useState<Cilindro[]>([]);
  const [mantAbierto, setMantAbierto] =
    useState<MantenimientoConAsientos | null>(null);
  const destino = useDestino(instrumento, instrumentos, catalogo);

  const leerProveedores = useCallback(async () => {
    try {
      setProveedores(await leer<Proveedor[]>("/api/inventario/proveedores"));
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Error inesperado");
    }
  }, []);
  const leerListas = useCallback(async () => {
    setMantAbierto(null);
    try {
      const [r, c, m] = await Promise.all([
        leer<Repuesto[]>("/api/inventario/repuestos"),
        leer<Cilindro[]>("/api/inventario/cilindros"),
        abiertoId === null
          ? null
          : leer<MantenimientoConAsientos>(`/api/mantenimiento/${abiertoId}`),
      ]);
      setRepuestos(r);
      setCilindros(c);
      if (m) {
        setMantAbierto(m);
        setRealizadoPor(m.proveedor ?? m.realizado_por ?? "");
        setResolucion(resolucionInicial(pendientesDe(m.repuestos), ""));
      }
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Error inesperado");
    }
  }, [abiertoId]);

  if (destino.estados.length === 0) return null;

  // Sin mantenimiento, lo que se registra es el cambio.
  const cambia = eleccion === "ninguno" || elegioCambiar;
  const registro = queSeRegistra(eleccion, cambia, destino.estado);
  const tipos = catalogo.tipos_mantenimiento.filter((t) => t.de_equipo);
  const tipo = tipos.find((t) => t.tipo === eleccion);
  const instantaneo = tipo?.instantaneo ?? false;
  const cierra = registro === "cierre" || registro === "vuelta";
  const enElLugar = registro === "mantenimiento" || registro === "hecho";
  // Un mantenimiento hecho donde está tiene inicio y fin; lo demás, un momento.
  const conRango = enElLugar && !instantaneo;
  const sigue = conRango && !terminado;

  const isoInicio = buenosAiresAIso(conRango ? inicio : fin);
  const isoFin = sigue ? isoInicio : buenosAiresAIso(fin);

  const pendientes = mantAbierto ? pendientesDe(mantAbierto.repuestos) : [];
  const conPatrones = enElLugar && tipo?.con_patron === true;
  // Llevar repuestos es para el laboratorio o el service: en una estación se usan.
  const afuera =
    instrumento.sitio_tipo === "laboratorio" ||
    instrumento.sitio_tipo === "service_externo";
  const acciones: AccionRepuesto[] =
    registro === "salida"
      ? ["llevar", "consumo"]
      : registro === "mantenimiento" && sigue && afuera
        ? ["consumo", "llevar"]
        : ["consumo"];
  const conDetalle = registro !== null && registro !== "movimiento";
  const lineas = conDetalle
    ? aLineas(filas).filter((l) => acciones.includes(l.accion))
    : [];

  const problema = noVaJunto({
    eleccion,
    cambia,
    estado: destino.estado,
    abiertoId,
    instantaneo,
  });
  const hoy = [
    textoEstado(instrumento, catalogo),
    sitioDelEquipo(instrumento, catalogo),
  ]
    .filter(Boolean)
    .join(" en ");
  const proveedorHoy = proveedorDelEquipo(instrumento);

  const falta = faltante([
    [
      eleccion !== "",
      "Elegí qué mantenimiento fue, o «Ninguno» si solo cambia de lugar o de estado.",
    ],
    [
      nota.trim().length >= MOTIVO_MIN,
      `Escribí qué pasó: al menos ${MOTIVO_MIN} caracteres.`,
    ],
    requisitoInstante(isoInicio),
    requisitoInstante(isoFin),
    [
      isoInicio === null ||
        isoFin === null ||
        Date.parse(isoFin) >= Date.parse(isoInicio),
      "El fin no puede ser anterior al inicio.",
    ],
    ...(cambia ? destino.requisitos : []),
    [problema === null, problema ?? ""],
    [
      !cierra || mantAbierto !== null,
      "Esperá: se está leyendo el mantenimiento abierto.",
    ],
    [
      !cierra || faltaResolver(pendientes, resolucion) === null,
      faltaResolver(pendientes, resolucion) ?? "",
    ],
    [!conDetalle || faltaEnFilas(filas) === null, faltaEnFilas(filas) ?? ""],
  ]);

  const abrir = (v: boolean) => {
    if (v) {
      setEleccion(
        abiertoId !== null ? "cierre" : !ubicado || vuelta ? "ninguno" : "",
      );
      setNota("");
      setInicio(ahoraBuenosAires());
      setFin(ahoraBuenosAires());
      setTerminado(true);
      // El que está afuera con uno abierto: lo común es que esté volviendo.
      setCambia(
        abiertoId !== null && instrumento.estado === "en_mantenimiento",
      );
      setDetalle(false);
      setRealizadoPor("");
      setRemito("");
      setProveedor(
        instrumento.estado === "en_mantenimiento"
          ? instrumento.proveedor_id
          : null,
      );
      setPatrones(SIN_PATRONES);
      setFilas([]);
      setResolucion({});
      destino.reiniciar();
      leerProveedores();
      leerListas();
    }
    setAbierto(v);
  };

  const registrar = async () => {
    if (registro === null) return;
    setEnviando(true);
    try {
      const comun = {
        descripcion: nota,
        realizado_por: realizadoPor,
        proveedor_id: proveedor,
        remito,
        ...(conPatrones ? patrones : SIN_PATRONES),
        repuestos: lineas,
      };
      const cierre = {
        trabajo: nota,
        realizado_por: realizadoPor,
        repuestos: [
          ...lineasDeResolucion(
            pendientes,
            resolucion,
            mantAbierto?.sitio_code ?? "",
          ),
          ...lineas,
        ],
      };
      if (registro === "mantenimiento") {
        const pedido: RegistrarPedido = {
          tipo: eleccion as TipoMantenimiento,
          instrument_id: instrumento.instrument_id,
          inicio: isoInicio,
          fin: sigue ? null : isoFin,
          ...comun,
        };
        await enviar("/api/mantenimiento", pedido);
      } else if (registro === "cierre") {
        const pedido: CerrarPedido = {
          fin: isoFin as string,
          ...SIN_PATRONES,
          ...cierre,
        };
        await enviar(`/api/mantenimiento/${abiertoId}/cerrar`, pedido);
      } else {
        await enviarMovimiento({
          ...destino.pedido(),
          instrument_id: instrumento.instrument_id,
          instante: isoFin as string,
          motivo: nota,
          mantenimiento:
            registro === "salida"
              ? {
                  tipo: eleccion as SalidaPedido["tipo"],
                  descripcion: nota,
                  remito,
                  repuestos: lineas,
                }
              : null,
          cierre:
            registro === "vuelta"
              ? { mantenimiento_id: abiertoId as number, ...cierre }
              : null,
          hecho:
            registro === "hecho"
              ? {
                  tipo: eleccion as TipoMantenimiento,
                  inicio: isoInicio as string,
                  terminado: !sigue,
                  ...comun,
                }
              : null,
        });
      }
      toast.success("Registrado en la historia del equipo");
      setAbierto(false);
      onRegistrado();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Error inesperado");
    } finally {
      setEnviando(false);
    }
  };

  const etiquetaNota =
    eleccion === "ninguno"
      ? "Motivo"
      : registro === "salida" || sigue
        ? "Qué falla o qué se va a hacer"
        : "Qué se hizo";
  const queHayPlegado = [
    conPatrones && "patrones",
    "repuestos",
    registro !== "salida" && "quién lo hizo",
    !cierra && "remito",
  ]
    .filter(Boolean)
    .join(", ");
  const resumen = textoRegistro({
    registro,
    tipo: tipo?.nombre ?? "",
    terminado: !sigue,
    abiertoId,
    estado:
      cambia && destino.estado ? nombreEstado(destino.estado, catalogo) : "",
    lugar: destino.lugar,
  });

  return (
    <Dialog open={abierto} onOpenChange={abrir}>
      <DialogTrigger asChild>
        {compacto ? (
          <Button
            variant="ghost"
            size="xs"
            title={vuelta ? undefined : ACCION_EQUIPO}
            aria-label={`${vuelta ? "Registrar vuelta" : ACCION_EQUIPO} de ${nombreAparato(instrumento)}`}
          >
            <ClipboardPlus />
            <span className={claseTexto}>
              {vuelta ? "Registrar vuelta" : "Registrar"}
            </span>
          </Button>
        ) : (
          <BotonPrincipal texto={ACCION_EQUIPO} />
        )}
      </DialogTrigger>
      <DialogContent className="max-h-[92svh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>{ACCION_EQUIPO}</DialogTitle>
          <DialogDescription>
            {nombreAparato(instrumento)}.{" "}
            {ubicado
              ? `Hoy: ${hoy}${proveedorHoy ? `, con ${proveedorHoy}` : ""}${
                  instrumento.estado_desde
                    ? `, desde el ${formatearBuenosAires(instrumento.estado_desde)}`
                    : ""
                }.`
              : "Está sin ubicar: primero se registra dónde queda."}
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-4 sm:grid-cols-2">
          {ubicado && (
            <fieldset className="grid gap-2 sm:col-span-2">
              <legend className="mb-2 text-sm font-medium">
                Mantenimiento
              </legend>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {abiertoId !== null && (
                  <Opcion
                    grupo="intervencion-tipo"
                    className="col-span-full"
                    elegida={eleccion === "cierre"}
                    onElegir={() => setEleccion("cierre")}
                  >
                    Cierra el{" "}
                    {mantAbierto
                      ? `${mantAbierto.tipo_nombre.toLowerCase()} #${abiertoId}: ${mantAbierto.descripcion}`
                      : `#${abiertoId}, que está abierto`}
                  </Opcion>
                )}
                {tipos.map((t) => (
                  <Opcion
                    key={t.tipo}
                    grupo="intervencion-tipo"
                    elegida={eleccion === t.tipo}
                    onElegir={() => setEleccion(t.tipo)}
                  >
                    {t.nombre}
                  </Opcion>
                ))}
                <Opcion
                  grupo="intervencion-tipo"
                  elegida={eleccion === "ninguno"}
                  onElegir={() => setEleccion("ninguno")}
                >
                  Ninguno
                </Opcion>
              </div>
              {(tipo || eleccion === "ninguno") && (
                <p className="text-xs text-muted-foreground">
                  {tipo
                    ? tipo.descripcion
                    : "Solo cambia de ubicación o de estado."}
                </p>
              )}
            </fieldset>
          )}

          <div className="grid gap-1.5 sm:col-span-2">
            <Label htmlFor="intervencion-nota">{etiquetaNota}</Label>
            <textarea
              id="intervencion-nota"
              className="min-h-16 rounded-md border border-input px-3 py-2 text-sm focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1"
              placeholder={`Lo que va en el logbook (al menos ${MOTIVO_MIN} caracteres)`}
              maxLength={MOTIVO_MAX}
              value={nota}
              onChange={(e) => setNota(e.target.value)}
            />
          </div>

          {conRango ? (
            <>
              <CampoInstante
                id="intervencion-inicio"
                etiqueta="Inicio"
                valor={inicio}
                onCambio={setInicio}
              />
              <CampoFin
                id="intervencion-fin"
                valor={fin}
                onCambio={setFin}
                terminado={terminado}
                onTerminado={setTerminado}
              />
            </>
          ) : (
            <CampoInstante
              id="intervencion-instante"
              valor={fin}
              onCambio={setFin}
            />
          )}

          <fieldset className="grid gap-2 border-t border-border pt-4 sm:col-span-2">
            <legend className="sr-only">Cómo queda el equipo</legend>
            <span aria-hidden className="text-sm font-medium">
              Cómo queda el equipo
            </span>
            {eleccion !== "ninguno" && (
              <div className="grid gap-2 sm:grid-cols-2">
                <Opcion
                  grupo="intervencion-cambia"
                  elegida={!cambia}
                  onElegir={() => setCambia(false)}
                >
                  Igual: {hoy}
                </Opcion>
                <Opcion
                  grupo="intervencion-cambia"
                  elegida={cambia}
                  onElegir={() => setCambia(true)}
                >
                  Cambia de ubicación o estado
                </Opcion>
              </div>
            )}
          </fieldset>
          {cambia && (
            <CamposDestino
              destino={destino}
              instrumento={instrumento}
              catalogo={catalogo}
              proveedores={proveedores}
              onProveedorNuevo={leerProveedores}
            />
          )}
          {problema && (
            <p className="text-sm text-aviso-fuerte sm:col-span-2">
              {problema}
            </p>
          )}

          {cierra && pendientes.length > 0 && mantAbierto && (
            <div className="grid gap-1.5 sm:col-span-2">
              <span className="text-sm font-medium">Lo que se llevó</span>
              <p className="text-xs text-muted-foreground">
                No se cierra con repuestos sin resolver: de cada uno, cuántos se
                usaron y cuántos volvieron.
              </p>
              <ResolucionPendientes
                pendientes={pendientes}
                resolucion={resolucion}
                onCambio={setResolucion}
                sitios={sitiosActivos(catalogo.sitios)}
                sitioDelMantenimiento={mantAbierto.sitio_code}
              />
            </div>
          )}

          {conDetalle && (
            <Button
              variant="ghost"
              size="sm"
              className="-ml-2 h-auto min-h-8 justify-self-start whitespace-normal text-left sm:col-span-2"
              aria-expanded={detalle}
              aria-controls="intervencion-detalle"
              onClick={() => setDetalle(!detalle)}
            >
              <ChevronDown
                className={cn("transition-transform", detalle && "rotate-180")}
              />
              {`${detalle ? "Ocultar" : "Agregar"} ${queHayPlegado}`}
            </Button>
          )}
          {conDetalle && detalle && (
            <div
              id="intervencion-detalle"
              className="grid gap-4 sm:col-span-2 sm:grid-cols-2"
            >
              {conPatrones && (
                <CampoPatrones
                  instrumentos={instrumentos}
                  cilindros={cilindros}
                  valor={patrones}
                  onCambio={setPatrones}
                />
              )}
              {registro !== "salida" && (
                <div className="grid content-start gap-1.5">
                  <Label htmlFor="intervencion-realizado">Quién lo hizo</Label>
                  <Input
                    id="intervencion-realizado"
                    value={realizadoPor}
                    onChange={(e) => setRealizadoPor(e.target.value)}
                    placeholder="Técnico propio o del proveedor"
                  />
                </div>
              )}
              {!cierra && (
                <div className="grid content-start gap-1.5">
                  <Label htmlFor="intervencion-remito">
                    Remito u orden (si hay)
                  </Label>
                  <Input
                    id="intervencion-remito"
                    value={remito}
                    onChange={(e) => setRemito(e.target.value)}
                  />
                </div>
              )}
              {enElLugar && (
                <CampoProveedor
                  id="intervencion-proveedor"
                  etiqueta="Proveedor (si lo hizo uno)"
                  proveedores={proveedores}
                  rubro="mantenimiento"
                  valor={proveedor}
                  onCambio={setProveedor}
                  onNuevo={leerProveedores}
                  sinDato="Ninguno"
                />
              )}
              <div className="grid gap-1.5 sm:col-span-2">
                <span className="text-sm font-medium">
                  {cierra ? "Otros repuestos usados" : "Repuestos"}
                </span>
                <p className="text-xs text-muted-foreground">
                  {acciones.includes("llevar")
                    ? "«Se lleva»: pasa al sitio del mantenimiento y queda pendiente hasta que se use o vuelva. «Se usó»: baja el stock."
                    : "Los que se usaron: bajan del stock del sitio de donde salieron."}
                </p>
                <LineasRepuestos
                  id="intervencion-repuestos"
                  filas={filas}
                  onCambio={setFilas}
                  repuestos={repuestos}
                  sitios={sitiosActivos(catalogo.sitios)}
                  acciones={acciones}
                  sitioDelMantenimiento={
                    registro === "salida"
                      ? destino.sitio || null
                      : instrumento.sitio_code
                  }
                />
              </div>
            </div>
          )}
        </div>
        <DialogFooter className="items-center gap-3 sm:justify-between">
          <p className="text-xs text-muted-foreground">{resumen}</p>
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
