"use client";

import { Loader2, Undo2 } from "lucide-react";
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
import { faltante, requisitoMotivo } from "@/lib/faltante";
import type { MovimientoCilindro } from "@/lib/inventario/cilindros/models";
import {
  detalleMovimientoCilindro,
  EFECTO_ANULAR_CILINDRO,
  ETIQUETA_TIPO_CILINDRO,
} from "@/lib/inventario/cilindros/presentacion";
import { MOTIVO_MIN } from "@/lib/inventario/models";
import { CampoMotivo } from "../../components/campos";
import { enviar } from "../../components/enviar-movimiento";

// Anular no borra: agrega una fila al log que deja sin efecto al movimiento.
// La base solo acepta el último vigente del cilindro.
export default function AnularMovimientoCilindro({
  movimiento,
  onAnulado,
}: {
  movimiento: MovimientoCilindro;
  onAnulado: () => void;
}) {
  const [abierto, setAbierto] = useState(false);
  const [motivo, setMotivo] = useState("");
  const [enviando, setEnviando] = useState(false);
  const etiqueta = ETIQUETA_TIPO_CILINDRO[movimiento.tipo];

  const anular = async () => {
    setEnviando(true);
    try {
      await enviar(
        `/api/inventario/cilindros/movimientos/${movimiento.movimiento_id}/anular`,
        { motivo },
      );
      toast.success(`Movimiento #${movimiento.movimiento_id} anulado`);
      setAbierto(false);
      setMotivo("");
      onAnulado();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Error inesperado");
    } finally {
      setEnviando(false);
    }
  };

  return (
    <Dialog open={abierto} onOpenChange={setAbierto}>
      <DialogTrigger asChild>
        <Button variant="ghost" size="sm">
          <Undo2 className="h-4 w-4" />
          Anular
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            Anular {etiqueta.toLowerCase()} #{movimiento.movimiento_id}
          </DialogTitle>
          <DialogDescription>
            Cilindro {movimiento.numero_cilindro}: {etiqueta.toLowerCase()}{" "}
            {detalleMovimientoCilindro(movimiento)}.{" "}
            {EFECTO_ANULAR_CILINDRO[movimiento.tipo]} Una anulación no se
            deshace: si hace falta, se registra el movimiento de nuevo.
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-4">
          <CampoMotivo
            id="cilindro-anulacion-motivo"
            valor={motivo}
            onCambio={setMotivo}
            ayuda="Por qué se anula (al menos 10 caracteres)"
          />
        </div>
        <DialogFooter>
          <BotonInactivo
            variant="destructive"
            onClick={anular}
            disabled={enviando}
            motivoInactivo={faltante([requisitoMotivo(motivo, MOTIVO_MIN)])}
          >
            {enviando && <Loader2 className="h-4 w-4 animate-spin" />}
            Anular
          </BotonInactivo>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
