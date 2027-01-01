"use client";

import { CheckCircle2, Loader2 } from "lucide-react";
import { useState } from "react";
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
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { faltante, requisitoInstante } from "@/lib/faltante";
import type { CatalogoInventario } from "@/lib/inventario/models";
import {
  ahoraBuenosAires,
  buenosAiresAIso,
  formatearBuenosAires,
  sitiosActivos,
} from "@/lib/inventario/presentacion";
import type { Repuesto } from "@/lib/inventario/repuestos/models";
import type { CerrarPedido, Mantenimiento } from "@/lib/mantenimiento/models";
import {
  faltaResolver,
  lineasDeResolucion,
  pendientesDe,
  queSeMantuvo,
  type Resolucion,
  resolucionInicial,
} from "@/lib/mantenimiento/presentacion";
import { CampoInstante } from "../../inventario/components/campos";
import { enviar } from "../../inventario/components/enviar-movimiento";
import {
  aLineas,
  type FilaRepuesto,
  faltaEnFilas,
  LineasRepuestos,
} from "./lineas-repuestos";
import { ResolucionPendientes } from "./resolucion-pendientes";

/**
 * Cerrar un mantenimiento abierto sin mover el equipo (uno en la estación, o
 * uno de un sitio): cuándo terminó, qué se hizo, quién, y qué pasó con lo que
 * se llevó. El de un equipo que está en el laboratorio o el service se cierra
 * con su vuelta, desde «Registrar mantenimiento»; este botón lo cierra sin
 * vuelta (el equipo sigue donde está).
 */
export default function CerrarMantenimiento({
  mantenimiento,
  catalogo,
  repuestos,
  onCerrado,
}: {
  mantenimiento: Mantenimiento;
  catalogo: CatalogoInventario;
  repuestos: Repuesto[];
  onCerrado: () => void;
}) {
  const [abierto, setAbierto] = useState(false);
  const [fin, setFin] = useState("");
  const [trabajo, setTrabajo] = useState("");
  const [realizadoPor, setRealizadoPor] = useState("");
  const [resolucion, setResolucion] = useState<
    Record<number, Resolucion | undefined>
  >({});
  const [filas, setFilas] = useState<FilaRepuesto[]>([]);
  const [enviando, setEnviando] = useState(false);

  const pendientes = pendientesDe(mantenimiento.repuestos);
  const iso = buenosAiresAIso(fin);
  const falta = faltante([
    requisitoInstante(iso),
    [
      iso === null || Date.parse(iso) >= Date.parse(mantenimiento.inicio),
      `El fin no puede ser anterior al inicio (${formatearBuenosAires(mantenimiento.inicio)}).`,
    ],
    [
      faltaResolver(pendientes, resolucion) === null,
      faltaResolver(pendientes, resolucion) ?? "",
    ],
    [
      faltaEnFilas(filas, ["consumo"]) === null,
      faltaEnFilas(filas, ["consumo"]) ?? "",
    ],
  ]);

  const abrir = (v: boolean) => {
    if (v) {
      setFin(ahoraBuenosAires());
      setTrabajo("");
      setRealizadoPor(mantenimiento.realizado_por ?? "");
      setResolucion(resolucionInicial(pendientes, ""));
      setFilas([]);
    }
    setAbierto(v);
  };

  const cerrar = async () => {
    setEnviando(true);
    try {
      const pedido: CerrarPedido = {
        fin: iso as string,
        trabajo,
        realizado_por: realizadoPor,
        equipos: [],
        cilindros: [],
        repuestos: [
          ...lineasDeResolucion(
            pendientes,
            resolucion,
            mantenimiento.sitio_code,
          ),
          ...aLineas(filas),
        ],
      };
      await enviar(
        `/api/mantenimiento/${mantenimiento.mantenimiento_id}/cerrar`,
        pedido,
      );
      toast.success(`Mantenimiento #${mantenimiento.mantenimiento_id} cerrado`);
      setAbierto(false);
      onCerrado();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Error inesperado");
    } finally {
      setEnviando(false);
    }
  };

  return (
    <Dialog open={abierto} onOpenChange={abrir}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm">
          <CheckCircle2 className="h-4 w-4" />
          Cerrar
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[92svh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>
            Cerrar el mantenimiento #{mantenimiento.mantenimiento_id}
          </DialogTitle>
          <DialogDescription>
            {queSeMantuvo(mantenimiento)}: {mantenimiento.descripcion}
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-4 sm:grid-cols-2">
          <CampoInstante
            id="cerrar-fin"
            etiqueta="Fin"
            valor={fin}
            onCambio={setFin}
          />
          <div className="grid gap-1.5">
            <Label htmlFor="cerrar-realizado">Quién lo hizo</Label>
            <Input
              id="cerrar-realizado"
              value={realizadoPor}
              onChange={(e) => setRealizadoPor(e.target.value)}
            />
          </div>
          <div className="grid gap-1.5 sm:col-span-2">
            <Label htmlFor="cerrar-trabajo">Qué se hizo</Label>
            <textarea
              id="cerrar-trabajo"
              className="min-h-20 rounded-md border border-input px-3 py-2 text-sm"
              placeholder="El trabajo, si la descripción no lo dice ya"
              value={trabajo}
              onChange={(e) => setTrabajo(e.target.value)}
            />
          </div>
          {pendientes.length > 0 && (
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
                sitioDelMantenimiento={mantenimiento.sitio_code}
              />
            </div>
          )}
          <div className="grid gap-1.5 sm:col-span-2">
            <span className="text-sm font-medium">Otros repuestos usados</span>
            <LineasRepuestos
              id="cerrar-repuestos"
              filas={filas}
              onCambio={setFilas}
              repuestos={repuestos}
              sitios={sitiosActivos(catalogo.sitios)}
              acciones={["consumo"]}
              sitioDelMantenimiento={mantenimiento.sitio_code}
            />
          </div>
        </div>
        <DialogFooter>
          <BotonInactivo
            onClick={cerrar}
            disabled={enviando}
            motivoInactivo={falta}
          >
            {enviando && <Loader2 className="h-4 w-4 animate-spin" />}
            Cerrar el mantenimiento
          </BotonInactivo>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
