"use client";

import { Loader2, Plus, Wrench } from "lucide-react";
import { useCallback, useState } from "react";
import { toast } from "sonner";
import { BotonInactivo } from "@/components/boton-inactivo";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { faltante, requisitoInstante } from "@/lib/faltante";
import type { Cilindro } from "@/lib/inventario/cilindros/models";
import {
  type AccionRepuesto,
  type CatalogoInventario,
  DESCRIPCION_MIN,
  ESTADO_BAJA,
  type Instrumento,
  type TipoMantenimiento,
} from "@/lib/inventario/models";
import {
  ahoraBuenosAires,
  buenosAiresAIso,
  formatearBuenosAires,
  nombreAparato,
  sitiosActivos,
} from "@/lib/inventario/presentacion";
import type { Proveedor } from "@/lib/inventario/proveedores/models";
import type { Repuesto } from "@/lib/inventario/repuestos/models";
import type { RegistrarPedido } from "@/lib/mantenimiento/models";
import { CampoInstante } from "../../inventario/components/campos";
import { enviar } from "../../inventario/components/enviar-movimiento";
import { CampoProveedor } from "../../inventario/components/proveedores";
import { leer } from "../../inventario/components/use-inventario";
import {
  aLineas,
  type FilaRepuesto,
  faltaEnFilas,
  LineasRepuestos,
} from "./lineas-repuestos";

/** Los sitios donde se hace un mantenimiento de sitio: las estaciones y el laboratorio. */
const DE_SITIO = ["cabina", "laboratorio"];

/**
 * Registrar un mantenimiento: de un equipo o de un sitio (una estación, el
 * laboratorio), de un tipo. Lo que ya pasó se registra con su fin; lo que sigue
 * queda abierto y se cierra después. Con `salida`, es el de un equipo que ya
 * salió al laboratorio o al service sin su mantenimiento: empieza con esa
 * salida. La base valida todo (que el equipo estuviera en un sitio, el
 * stock, los patrones) y su mensaje es el que se muestra.
 */
export default function RegistrarMantenimiento({
  catalogo,
  instrumentos,
  repuestos,
  instrumento,
  salida,
  onRegistrado,
  boton = "lista",
}: {
  catalogo: CatalogoInventario;
  instrumentos: Instrumento[];
  repuestos: Repuesto[];
  /** El equipo, fijo (desde su ficha o desde En service). */
  instrumento?: Instrumento | null;
  /** La salida que lo abre: un equipo que ya está afuera. */
  salida?: { movimiento_id: number; instante: string } | null;
  onRegistrado: (id: number) => void;
  /** «lista»: el alta de la lista; «ficha»: en la ficha de un equipo; «salida»: en la fila de En service. */
  boton?: "lista" | "ficha" | "salida";
}) {
  const [abierto, setAbierto] = useState(false);
  const [de, setDe] = useState<"equipo" | "sitio">("equipo");
  const [equipoId, setEquipoId] = useState("");
  const [sitio, setSitio] = useState("");
  const [tipo, setTipo] = useState<TipoMantenimiento | "">("");
  const [inicio, setInicio] = useState("");
  const [termino, setTermino] = useState(true);
  const [fin, setFin] = useState("");
  const [descripcion, setDescripcion] = useState("");
  const [realizadoPor, setRealizadoPor] = useState("");
  const [proveedor, setProveedor] = useState<number | null>(null);
  const [remito, setRemito] = useState("");
  const [patrones, setPatrones] = useState<number[]>([]);
  const [cilindrosElegidos, setCilindrosElegidos] = useState<number[]>([]);
  const [filas, setFilas] = useState<FilaRepuesto[]>([]);
  const [proveedores, setProveedores] = useState<Proveedor[]>([]);
  const [cilindros, setCilindros] = useState<Cilindro[]>([]);
  const [enviando, setEnviando] = useState(false);

  const leerProveedores = useCallback(async () => {
    try {
      setProveedores(await leer<Proveedor[]>("/api/inventario/proveedores"));
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Error inesperado");
    }
  }, []);
  const leerCilindros = useCallback(async () => {
    try {
      setCilindros(await leer<Cilindro[]>("/api/inventario/cilindros"));
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Error inesperado");
    }
  }, []);

  const fijo = instrumento ?? null;
  const equipo =
    fijo ??
    instrumentos.find((i) => String(i.instrument_id) === equipoId) ??
    null;
  const deEquipo = fijo !== null || de === "equipo";
  const tipos = catalogo.tipos_mantenimiento.filter((t) =>
    deEquipo ? t.de_equipo : t.de_sitio,
  );
  const elegido = tipos.find((t) => t.tipo === tipo);
  const instantaneo = elegido?.instantaneo ?? false;
  const conFin = !salida && (instantaneo || termino);
  const sitioMant = deEquipo ? (equipo?.sitio_code ?? null) : sitio || null;
  const tipoSitio = catalogo.sitios.find(
    (s) => s.sitio_code === sitioMant,
  )?.tipo;
  // Llevar repuestos es para el laboratorio o el service: en una estación se usan ahí.
  const acciones: AccionRepuesto[] =
    tipoSitio === "laboratorio" || tipoSitio === "service_externo"
      ? ["consumo", "llevar"]
      : ["consumo"];
  const equiposVivos = instrumentos.filter(
    (i) => i.estado !== ESTADO_BAJA && i.sitio_code,
  );
  const calibradores = instrumentos.filter(
    (i) =>
      (i.clase === "calibrador" || i.clase === "generador_cero") &&
      i.estado !== ESTADO_BAJA,
  );
  const cilindrosVivos = cilindros.filter((c) => !c.de_baja);
  const sitiosDeMant = sitiosActivos(catalogo.sitios).filter((s) =>
    DE_SITIO.includes(s.tipo),
  );

  const isoInicio = salida ? salida.instante : buenosAiresAIso(inicio);
  const isoFin = instantaneo ? isoInicio : conFin ? buenosAiresAIso(fin) : null;
  const falta = faltante([
    [!deEquipo || equipo !== null, "Elegí el equipo."],
    [deEquipo || sitio !== "", "Elegí el sitio."],
    [tipo !== "", "Elegí el tipo de mantenimiento."],
    salida ? [true, ""] : requisitoInstante(isoInicio),
    [
      !conFin || instantaneo || isoFin !== null,
      "Escribí cuándo terminó, o desmarcá «Ya terminó».",
    ],
    [
      !conFin ||
        instantaneo ||
        isoFin === null ||
        isoInicio === null ||
        Date.parse(isoFin) >= Date.parse(isoInicio),
      "El fin no puede ser anterior al inicio.",
    ],
    [
      descripcion.trim().length >= DESCRIPCION_MIN,
      `Escribí la descripción: al menos ${DESCRIPCION_MIN} caracteres.`,
    ],
    [faltaEnFilas(filas) === null, faltaEnFilas(filas) ?? ""],
  ]);

  const abrir = (v: boolean) => {
    if (v) {
      setDe("equipo");
      setEquipoId("");
      setSitio("");
      setTipo(salida ? "correctivo" : "");
      setInicio(ahoraBuenosAires());
      setTermino(!salida);
      setFin(ahoraBuenosAires());
      setDescripcion("");
      setRealizadoPor("");
      setProveedor(
        fijo?.estado === "en_mantenimiento" ? fijo.proveedor_id : null,
      );
      setRemito("");
      setPatrones([]);
      setCilindrosElegidos([]);
      setFilas([]);
      leerProveedores();
      leerCilindros();
    }
    setAbierto(v);
  };

  const registrar = async () => {
    if (tipo === "") return;
    setEnviando(true);
    try {
      const pedido: RegistrarPedido = {
        tipo,
        instrument_id: deEquipo ? (equipo?.instrument_id ?? null) : null,
        sitio: deEquipo ? null : sitio,
        inicio: salida ? null : isoInicio,
        fin: isoFin,
        descripcion,
        realizado_por: realizadoPor,
        proveedor_id: proveedor,
        remito,
        movimiento_id: salida?.movimiento_id ?? null,
        equipos: elegido?.con_patron ? patrones : [],
        cilindros: elegido?.con_patron ? cilindrosElegidos : [],
        repuestos: aLineas(filas),
      };
      const { mantenimiento_id } = await enviar<{ mantenimiento_id: number }>(
        "/api/mantenimiento",
        pedido,
      );
      toast.success(`Mantenimiento #${mantenimiento_id} registrado`);
      setAbierto(false);
      onRegistrado(mantenimiento_id);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Error inesperado");
    } finally {
      setEnviando(false);
    }
  };

  const alternar = (lista: number[], id: number, si: boolean) =>
    si ? [...lista, id] : lista.filter((x) => x !== id);

  return (
    <Dialog open={abierto} onOpenChange={abrir}>
      <DialogTrigger asChild>
        {boton === "salida" ? (
          <Button variant="outline" size="sm" className="h-7 gap-1.5 px-2">
            <Plus />
            Registrar el mantenimiento
          </Button>
        ) : boton === "ficha" ? (
          <Button variant="ghost" size="sm">
            <Wrench className="h-4 w-4" />
            Registrar mantenimiento
          </Button>
        ) : (
          // Como «Dar de alta» en el inventario: 32 px, y solo el «+» si no entra.
          <Button
            variant="outline"
            size="sm"
            aria-label="Registrar mantenimiento"
            title="Registrar mantenimiento"
            className="w-8 px-0 @min-[300px]/marco:w-auto @min-[300px]/marco:px-3"
          >
            <Plus className="h-4 w-4" aria-hidden />
            <span className="hidden @min-[300px]/marco:inline">Registrar</span>
          </Button>
        )}
      </DialogTrigger>
      <DialogContent className="max-h-[92svh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>
            {fijo
              ? `Mantenimiento del ${nombreAparato(fijo)}`
              : "Registrar un mantenimiento"}
          </DialogTitle>
          <DialogDescription>
            {salida
              ? `Salió el ${formatearBuenosAires(salida.instante)}: el mantenimiento empieza con esa salida y queda abierto hasta que vuelva.`
              : "Lo que ya pasó se registra con su fin; lo que sigue queda abierto y se cierra después. Los repuestos usados bajan el stock."}
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-4 sm:grid-cols-2">
          {!fijo && (
            <div className="grid gap-1.5 sm:col-span-2">
              <span className="text-sm font-medium" id="mant-de">
                De
              </span>
              <div
                role="radiogroup"
                aria-labelledby="mant-de"
                className="flex gap-4 text-sm"
              >
                {(
                  [
                    ["equipo", "Un equipo"],
                    ["sitio", "Una estación o el laboratorio"],
                  ] as const
                ).map(([valor, texto]) => (
                  <label key={valor} className="flex items-center gap-2">
                    <input
                      type="radio"
                      name="mant-de"
                      value={valor}
                      checked={de === valor}
                      onChange={() => {
                        setDe(valor);
                        setTipo("");
                        setFilas([]);
                      }}
                      className="accent-primary"
                    />
                    {texto}
                  </label>
                ))}
              </div>
            </div>
          )}
          {!fijo && de === "equipo" && (
            <div className="grid gap-1.5 sm:col-span-2">
              <Label htmlFor="mant-equipo">Equipo</Label>
              <Select
                value={equipoId}
                onValueChange={(v) => {
                  setEquipoId(v);
                  setFilas([]);
                }}
              >
                <SelectTrigger id="mant-equipo">
                  <SelectValue placeholder="Elegir el equipo" />
                </SelectTrigger>
                <SelectContent>
                  {equiposVivos.map((i) => (
                    <SelectItem
                      key={i.instrument_id}
                      value={String(i.instrument_id)}
                    >
                      {nombreAparato(i)} — {i.sitio_nombre}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <p className="text-xs text-muted-foreground">
                Se registra donde estaba el equipo al empezar.
              </p>
            </div>
          )}
          {!fijo && de === "sitio" && (
            <div className="grid gap-1.5 sm:col-span-2">
              <Label htmlFor="mant-sitio">Sitio</Label>
              <Select
                value={sitio}
                onValueChange={(v) => {
                  setSitio(v);
                  setFilas([]);
                }}
              >
                <SelectTrigger id="mant-sitio">
                  <SelectValue placeholder="Elegir" />
                </SelectTrigger>
                <SelectContent>
                  {sitiosDeMant.map((s) => (
                    <SelectItem key={s.sitio_code} value={s.sitio_code}>
                      {s.tipo === "cabina" ? `Estación ${s.nombre}` : s.nombre}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}

          <div className="grid gap-1.5 sm:col-span-2">
            <Label htmlFor="mant-tipo">Tipo</Label>
            <Select
              value={tipo}
              onValueChange={(v) => setTipo(v as TipoMantenimiento)}
            >
              <SelectTrigger id="mant-tipo">
                <SelectValue placeholder="Elegir el tipo" />
              </SelectTrigger>
              <SelectContent>
                {tipos
                  .filter((t) => !salida || !t.instantaneo)
                  .map((t) => (
                    <SelectItem key={t.tipo} value={t.tipo}>
                      {t.nombre}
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

          {!salida && (
            <CampoInstante
              id="mant-inicio"
              etiqueta={
                instantaneo ? "Cuándo (Buenos Aires)" : "Empezó (Buenos Aires)"
              }
              valor={inicio}
              onCambio={setInicio}
            />
          )}
          {!salida && !instantaneo && (
            <div className="grid gap-1.5">
              <label
                htmlFor="mantenimiento-termino"
                className="flex items-center gap-2 text-sm font-medium"
              >
                <Checkbox
                  id="mantenimiento-termino"
                  checked={termino}
                  onCheckedChange={(v) => setTermino(v === true)}
                />
                Ya terminó
              </label>
              {termino ? (
                <Input
                  aria-label="Terminó (Buenos Aires)"
                  type="datetime-local"
                  step={60}
                  value={fin}
                  onChange={(e) => setFin(e.target.value)}
                />
              ) : (
                <p className="text-xs text-muted-foreground">
                  Queda abierto: se cierra cuando termine.
                </p>
              )}
            </div>
          )}

          <div className="grid gap-1.5 sm:col-span-2">
            <Label htmlFor="mant-descripcion">
              {conFin ? "Qué se hizo" : "Qué falla o qué se va a hacer"}
            </Label>
            <textarea
              id="mant-descripcion"
              className="min-h-20 rounded-md border border-input px-3 py-2 text-sm"
              placeholder={`Lo que va en el logbook (al menos ${DESCRIPCION_MIN} caracteres)`}
              value={descripcion}
              onChange={(e) => setDescripcion(e.target.value)}
            />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="mant-realizado">Quién lo hizo (si se sabe)</Label>
            <Input
              id="mant-realizado"
              value={realizadoPor}
              onChange={(e) => setRealizadoPor(e.target.value)}
              placeholder="Técnico propio o del proveedor"
            />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="mant-remito">Remito u orden (si hay)</Label>
            <Input
              id="mant-remito"
              value={remito}
              onChange={(e) => setRemito(e.target.value)}
            />
          </div>
          {!salida && (
            <CampoProveedor
              id="mant-proveedor"
              etiqueta="Proveedor (si lo hizo uno)"
              proveedores={proveedores}
              rubro="mantenimiento"
              valor={proveedor}
              onCambio={setProveedor}
              onNuevo={leerProveedores}
              sinDato="Ninguno"
            />
          )}

          {elegido?.con_patron && deEquipo && (
            <fieldset className="grid gap-2 rounded-md border border-border p-3 sm:col-span-2">
              <legend className="px-1 text-sm font-medium">
                Con qué se hizo
              </legend>
              <p className="text-xs text-muted-foreground">
                El calibrador o el generador de aire cero, y los cilindros de
                gas patrón.
              </p>
              <div className="grid gap-1 sm:grid-cols-2">
                {calibradores.map((c) => (
                  <label
                    key={c.instrument_id}
                    htmlFor={`patron-equipo-${c.instrument_id}`}
                    className="flex items-center gap-2 text-sm"
                  >
                    <Checkbox
                      id={`patron-equipo-${c.instrument_id}`}
                      checked={patrones.includes(c.instrument_id)}
                      onCheckedChange={(v) =>
                        setPatrones(
                          alternar(patrones, c.instrument_id, v === true),
                        )
                      }
                    />
                    {nombreAparato(c)}
                  </label>
                ))}
                {cilindrosVivos.map((c) => (
                  <label
                    key={c.cilindro_id}
                    htmlFor={`patron-cilindro-${c.cilindro_id}`}
                    className="flex items-center gap-2 text-sm"
                  >
                    <Checkbox
                      id={`patron-cilindro-${c.cilindro_id}`}
                      checked={cilindrosElegidos.includes(c.cilindro_id)}
                      onCheckedChange={(v) =>
                        setCilindrosElegidos(
                          alternar(
                            cilindrosElegidos,
                            c.cilindro_id,
                            v === true,
                          ),
                        )
                      }
                    />
                    Cilindro {c.numero_cilindro} · {c.gas}
                    {c.vencido && (
                      <span className="text-xs text-red-700">(vencido)</span>
                    )}
                  </label>
                ))}
              </div>
            </fieldset>
          )}

          {(deEquipo ? equipo !== null : sitio !== "") && (
            <div className="grid gap-1.5 sm:col-span-2">
              <span className="text-sm font-medium">Repuestos</span>
              <p className="text-xs text-muted-foreground">
                {acciones.includes("llevar")
                  ? "Los que se usaron, y los que se lleva el laboratorio o el service: esos quedan pendientes hasta que se usen o vuelvan."
                  : "Los que se usaron: bajan del stock del sitio de donde salieron."}
              </p>
              <LineasRepuestos
                id="mant-repuestos"
                filas={filas}
                onCambio={setFilas}
                repuestos={repuestos}
                sitios={sitiosActivos(catalogo.sitios)}
                acciones={acciones}
                sitioDelMantenimiento={sitioMant}
              />
            </div>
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
