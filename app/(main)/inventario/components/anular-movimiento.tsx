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
import { Label } from "@/components/ui/label";
import { withBasePath } from "@/lib/base-path";
import { faltante, requisitoMotivo } from "@/lib/faltante";
import { MOTIVO_MIN, type Movimiento } from "@/lib/inventario/models";
import {
  detalleMovimiento,
  ETIQUETA_TIPO,
  nombreAparato,
} from "@/lib/inventario/presentacion";

// Anular no borra: agrega una fila al log que deja sin efecto al movimiento. La
// base solo acepta el último vigente del instrumento, y la minutal recalcula
// sola los minutos cuya atribución cambia. Un recambio (data V32) se anula
// desde el movimiento del que entró: la base anula los dos juntos.
const RECAMBIO =
  "Si entró a un puesto donde medía otro equipo, aquel vuelve a su puesto.";
const EFECTO: Partial<Record<Movimiento["tipo"], string>> = {
  alta: "El instrumento deja de estar en el inventario; el log lo sigue nombrando.",
  instalacion: `El instrumento vuelve a donde estaba, sin puesto, y los minutos desde entonces quedan sin atribuir. ${RECAMBIO}`,
  retiro:
    "El instrumento vuelve a su puesto, y si medía, los minutos desde el retiro vuelven a atribuírsele.",
  mudanza: `El instrumento vuelve al puesto de antes, y los minutos desde la mudanza se atribuyen otra vez como antes. ${RECAMBIO}`,
  ubicacion: "El instrumento vuelve al sitio de antes.",
  baja: "El instrumento vuelve al inventario, en el sitio donde estaba.",
};

export default function AnularMovimiento({
  movimiento,
  onAnulado,
}: {
  movimiento: Movimiento;
  onAnulado: () => void;
}) {
  const [abierto, setAbierto] = useState(false);
  const [motivo, setMotivo] = useState("");
  const [enviando, setEnviando] = useState(false);

  const anular = async () => {
    setEnviando(true);
    try {
      const res = await fetch(
        withBasePath(
          `/api/inventario/movimientos/${movimiento.movimiento_id}/anular`,
        ),
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ motivo }),
        },
      );
      const cuerpo = await res.json().catch(() => null);
      if (!res.ok) throw new Error(cuerpo?.error ?? "Error al anular");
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
        <Button variant="ghost" size="xs">
          <Undo2 className="h-4 w-4" />
          Anular
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            Anular {ETIQUETA_TIPO[movimiento.tipo].toLowerCase()} #
            {movimiento.movimiento_id}
          </DialogTitle>
          <DialogDescription>
            {nombreAparato(movimiento)}: {detalleMovimiento(movimiento)}.{" "}
            {EFECTO[movimiento.tipo]}
            {movimiento.abre_mantenimiento_id !== null &&
              ` Se anula también el mantenimiento #${movimiento.abre_mantenimiento_id}, que abrió esta salida, y sus repuestos vuelven al stock.`}
            {movimiento.cierra_mantenimiento_id !== null &&
              ` El mantenimiento #${movimiento.cierra_mantenimiento_id}, que se cerró con este movimiento, queda abierto otra vez.`}{" "}
            Una anulación no se deshace: si hace falta, se registra el
            movimiento de nuevo.
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-1.5">
          <Label htmlFor="motivo-anulacion">Motivo</Label>
          <textarea
            id="motivo-anulacion"
            className="min-h-20 rounded-md border border-input px-3 py-2 text-sm"
            placeholder="Por qué se anula (al menos 10 caracteres)"
            value={motivo}
            onChange={(e) => setMotivo(e.target.value)}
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
