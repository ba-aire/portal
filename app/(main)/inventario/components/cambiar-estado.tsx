"use client";

import { Activity, Loader2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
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
import {
  type CatalogoInventario,
  ESTADO_BAJA,
  type Instrumento,
  MOTIVO_MIN,
} from "@/lib/inventario/models";
import {
  ahoraBuenosAires,
  buenosAiresAIso,
  nombreAparato,
  nombreEstado,
} from "@/lib/inventario/presentacion";
import { CampoInstante, CampoMotivo } from "./campos";
import { enviarMovimiento } from "./enviar-movimiento";

/**
 * Cambia el estado declarado de un equipo (ADR 0019). No lo mueve: un
 * analizador fuera de servicio sigue en su puesto hasta que alguien lo retire.
 * Silver no lo lee. De baja no se elige acá: es «Dar de baja».
 */
export default function CambiarEstado({
  instrumento,
  catalogo,
  onRegistrado,
}: {
  instrumento: Instrumento;
  catalogo: CatalogoInventario;
  onRegistrado: () => void;
}) {
  const [abierto, setAbierto] = useState(false);
  const [estado, setEstado] = useState("");
  const [instante, setInstante] = useState("");
  const [motivo, setMotivo] = useState("");
  const [enviando, setEnviando] = useState(false);

  if (instrumento.estado === ESTADO_BAJA) return null;

  const opciones = catalogo.estados.filter(
    (e) => !e.final && e.estado !== instrumento.estado,
  );
  const elegido = catalogo.estados.find((e) => e.estado === estado);
  const iso = buenosAiresAIso(instante);
  const completo =
    iso !== null && estado !== "" && motivo.trim().length >= MOTIVO_MIN;

  const abrir = (v: boolean) => {
    if (v) {
      setEstado("");
      setInstante(ahoraBuenosAires());
      setMotivo("");
    }
    setAbierto(v);
  };

  const registrar = async () => {
    setEnviando(true);
    try {
      const id = await enviarMovimiento({
        tipo: "cambio_estado",
        instrument_id: instrumento.instrument_id,
        estado,
        instante: iso,
        motivo,
      });
      toast.success(`Estado registrado (#${id})`);
      setAbierto(false);
      onRegistrado();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Error inesperado");
    } finally {
      setEnviando(false);
    }
  };

  return (
    <Dialog open={abierto} onOpenChange={abrir}>
      <DialogTrigger asChild>
        <Button variant="ghost" size="sm">
          <Activity className="h-4 w-4" />
          Cambiar estado
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>{nombreAparato(instrumento)}</DialogTitle>
          <DialogDescription>
            {instrumento.estado
              ? `Hoy: ${nombreEstado(instrumento.estado, catalogo)}.`
              : "Hoy no tiene estado registrado."}{" "}
            El estado lo declara quien registra; no cambia dónde está ni lo que
            mide.
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="grid gap-1.5">
            <Label htmlFor="estado-nuevo">Estado</Label>
            <Select value={estado} onValueChange={setEstado}>
              <SelectTrigger id="estado-nuevo">
                <SelectValue placeholder="Elegir" />
              </SelectTrigger>
              <SelectContent>
                {opciones.map((e) => (
                  <SelectItem key={e.estado} value={e.estado}>
                    {e.nombre}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <CampoInstante
            id="estado-instante"
            valor={instante}
            onCambio={setInstante}
          />
          {elegido && (
            <p className="text-xs text-muted-foreground sm:col-span-2">
              {elegido.descripcion}
            </p>
          )}
          <CampoMotivo
            id="estado-motivo"
            valor={motivo}
            onCambio={setMotivo}
            ayuda="Por qué: qué falla, qué repuesto espera, qué se verificó (al menos 10 caracteres)"
          />
        </div>
        <DialogFooter>
          <Button onClick={registrar} disabled={enviando || !completo}>
            {enviando && <Loader2 className="h-4 w-4 animate-spin" />}
            Registrar estado
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
