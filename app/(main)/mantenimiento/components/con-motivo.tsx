"use client";

import { Loader2, RotateCcw, Undo2 } from "lucide-react";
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
import { Label } from "@/components/ui/label";
import { faltante, requisitoMotivo } from "@/lib/faltante";
import { MOTIVO_MIN } from "@/lib/inventario/models";
import type { Mantenimiento } from "@/lib/mantenimiento/models";
import { enviar } from "../../inventario/components/enviar-movimiento";

const TEXTOS = {
  reabrir: {
    boton: "Reabrir",
    icono: RotateCcw,
    titulo: "Reabrir",
    efecto:
      "El cierre deja de valer, y los repuestos que se usaron o volvieron al cerrarlo se anulan: el stock vuelve a como estaba. Se cierra de nuevo con lo que corresponda.",
    hecho: "reabierto",
  },
  anular: {
    boton: "Anular",
    icono: Undo2,
    titulo: "Anular",
    efecto:
      "El mantenimiento deja de contar, y todos sus repuestos se anulan: el stock vuelve. Si lo abrió una salida, el equipo sigue donde está. Una anulación no se deshace.",
    hecho: "anulado",
  },
} as const;

/** Reabrir un mantenimiento cerrado, o anular uno: los dos con motivo. */
export default function ConMotivo({
  accion,
  mantenimiento,
  onHecho,
}: {
  accion: "reabrir" | "anular";
  mantenimiento: Mantenimiento;
  onHecho: () => void;
}) {
  const t = TEXTOS[accion];
  const [abierto, setAbierto] = useState(false);
  const [motivo, setMotivo] = useState("");
  const [enviando, setEnviando] = useState(false);

  const hacer = async () => {
    setEnviando(true);
    try {
      await enviar(
        `/api/mantenimiento/${mantenimiento.mantenimiento_id}/${accion}`,
        { motivo },
      );
      toast.success(
        `Mantenimiento #${mantenimiento.mantenimiento_id} ${t.hecho}`,
      );
      setAbierto(false);
      setMotivo("");
      onHecho();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Error inesperado");
    } finally {
      setEnviando(false);
    }
  };

  return (
    <Dialog open={abierto} onOpenChange={setAbierto}>
      <DialogTrigger asChild>
        <Button variant={accion === "anular" ? "ghost" : "outline"} size="sm">
          <t.icono className="h-4 w-4" />
          {t.boton}
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            {t.titulo} el mantenimiento #{mantenimiento.mantenimiento_id}
          </DialogTitle>
          <DialogDescription>{t.efecto}</DialogDescription>
        </DialogHeader>
        <div className="grid gap-1.5">
          <Label htmlFor={`motivo-${accion}`}>Motivo</Label>
          <textarea
            id={`motivo-${accion}`}
            className="min-h-20 rounded-md border border-input px-3 py-2 text-sm"
            placeholder={`Por qué (al menos ${MOTIVO_MIN} caracteres)`}
            value={motivo}
            onChange={(e) => setMotivo(e.target.value)}
          />
        </div>
        <DialogFooter>
          <BotonInactivo
            variant={accion === "anular" ? "destructive" : "default"}
            onClick={hacer}
            disabled={enviando}
            motivoInactivo={faltante([requisitoMotivo(motivo, MOTIVO_MIN)])}
          >
            {enviando && <Loader2 className="h-4 w-4 animate-spin" />}
            {t.boton}
          </BotonInactivo>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
