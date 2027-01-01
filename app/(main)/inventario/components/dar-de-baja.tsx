"use client";

import { Archive, Loader2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { BotonInactivo } from "@/components/boton-inactivo";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { faltante, requisitoInstante, requisitoMotivo } from "@/lib/faltante";
import {
  ACCION_EQUIPO,
  ESTADO_BAJA,
  type Instrumento,
  MOTIVO_MIN,
} from "@/lib/inventario/models";
import {
  ahoraBuenosAires,
  buenosAiresAIso,
  nombreAparato,
} from "@/lib/inventario/presentacion";
import { CampoInstante, CampoMotivo } from "./campos";
import { enviarMovimiento } from "./enviar-movimiento";

/**
 * Da de baja un equipo: sale del inventario para siempre (descarte,
 * devolución, robo). No tiene que ocupar un puesto (midiendo, a prueba, en
 * uso): la baja no cierra puestos, antes se lo pasa a fuera de servicio o a
 * mantenimiento. Después no admite movimientos; si fue un error, se anula la
 * baja.
 */
export default function DarDeBaja({
  instrumento,
  onRegistrado,
}: {
  instrumento: Instrumento;
  onRegistrado: () => void;
}) {
  const [abierto, setAbierto] = useState(false);
  const [instante, setInstante] = useState("");
  const [motivo, setMotivo] = useState("");
  const [enviando, setEnviando] = useState(false);

  if (instrumento.estado === ESTADO_BAJA) return null;
  const conPuesto = instrumento.rol !== null;

  const iso = buenosAiresAIso(instante);
  const falta = faltante([
    requisitoInstante(iso),
    requisitoMotivo(motivo, MOTIVO_MIN),
  ]);

  const abrir = (v: boolean) => {
    if (v) {
      setInstante(ahoraBuenosAires());
      setMotivo("");
    }
    setAbierto(v);
  };

  const registrar = async () => {
    setEnviando(true);
    try {
      const id = await enviarMovimiento({
        tipo: "baja",
        instrument_id: instrumento.instrument_id,
        instante: iso,
        motivo,
      });
      toast.success(`Baja registrada (#${id})`);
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
        {/* Con puesto queda inactivo, no deshabilitado: al tocarlo dice
            qué falta. */}
        <BotonInactivo
          variant="ghost"
          size="sm"
          className="text-destructive hover:text-destructive"
          motivoInactivo={
            conPuesto
              ? `Para darlo de baja, primero pasalo a fuera de servicio o a mantenimiento con «${ACCION_EQUIPO}».`
              : null
          }
        >
          <Archive className="h-4 w-4" />
          Dar de baja
        </BotonInactivo>
      </DialogTrigger>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Dar de baja {nombreAparato(instrumento)}</DialogTitle>
          <DialogDescription>
            Sale del inventario para siempre: deja de estar ubicado, queda de
            baja y no admite otros movimientos. Su historia se conserva. Si fue
            un error, se anula la baja desde la historia.
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-4 sm:grid-cols-2">
          <CampoInstante
            id="baja-instante"
            valor={instante}
            onCambio={setInstante}
          />
          <CampoMotivo
            id="baja-motivo"
            valor={motivo}
            onCambio={setMotivo}
            ayuda="Por qué sale: descarte, devolución, robo (al menos 10 caracteres)"
          />
        </div>
        <DialogFooter>
          <BotonInactivo
            variant="destructive"
            onClick={registrar}
            disabled={enviando}
            motivoInactivo={falta}
          >
            {enviando && <Loader2 className="h-4 w-4 animate-spin" />}
            Dar de baja
          </BotonInactivo>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
