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
import { MOTIVO_MIN } from "@/lib/inventario/models";
import type { MovimientoStock } from "@/lib/inventario/repuestos/models";
import {
  detalleMovimientoStock,
  ETIQUETA_TIPO_STOCK,
} from "@/lib/inventario/repuestos/presentacion";
import { CampoMotivo } from "../../components/campos";
import { enviar } from "../../components/enviar-movimiento";

// Anular no borra: agrega una fila al libro que deja sin efecto al movimiento.
// A diferencia de equipos y cilindros, se anula cualquiera, no solo el último,
// mientras el stock no quede negativo en ningún momento.
export default function AnularMovimientoStock({
  movimiento,
  unidad,
  onAnulado,
}: {
  movimiento: MovimientoStock;
  unidad: string;
  onAnulado: () => void;
}) {
  const [abierto, setAbierto] = useState(false);
  const [motivo, setMotivo] = useState("");
  const [enviando, setEnviando] = useState(false);
  const etiqueta = ETIQUETA_TIPO_STOCK[movimiento.tipo];

  const anular = async () => {
    setEnviando(true);
    try {
      await enviar(
        `/api/inventario/repuestos/movimientos/${movimiento.movimiento_id}/anular`,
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
            {etiqueta}: {detalleMovimientoStock(movimiento, unidad)}. El stock
            vuelve a como estaba sin este movimiento; si eso lo dejara negativo
            en algún momento (porque después se trasladó o se consumió), la base
            no lo deja. Una anulación no se deshace.
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-4">
          <CampoMotivo
            id="stock-anulacion-motivo"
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
