"use client";

import { Loader2, Pencil } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { BotonInactivo } from "@/components/boton-inactivo";
import { ConSubindices } from "@/components/con-subindices";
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
import {
  datosDelCilindro,
  revisarDatos,
  sinCambios,
} from "@/lib/inventario/cilindros/formulario";
import type { Cilindro } from "@/lib/inventario/cilindros/models";
import { MOTIVO_MIN } from "@/lib/inventario/models";
import type { Proveedor } from "@/lib/inventario/proveedores/models";
import { CampoMotivo } from "../../components/campos";
import { enviar } from "../../components/enviar-movimiento";
import { CamposDatosCilindro } from "./campos-datos";

/**
 * Corrige los datos de un cilindro ya dado de alta (data V33): los de su
 * certificado y los del cilindro. El gas no se edita (un cilindro de otro gas
 * es otro cilindro). La edición queda en la historia, con lo que cambió, y no
 * se anula: se vuelve a editar. Un cilindro de antes de V33 se puede editar
 * sin la incertidumbre ni la válvula; lo que ya tenía no se puede borrar.
 */
export default function EditarCilindro({
  cilindro,
  proveedores,
  onProveedores,
  fabricantes,
  onEditado,
}: {
  cilindro: Cilindro;
  proveedores: Proveedor[];
  onProveedores: () => void;
  fabricantes: string[];
  onEditado: () => void;
}) {
  const [abierto, setAbierto] = useState(false);
  const [datos, setDatos] = useState(() => datosDelCilindro(cilindro));
  const [motivo, setMotivo] = useState("");
  const [enviando, setEnviando] = useState(false);

  const abrir = (v: boolean) => {
    if (v) {
      setDatos(datosDelCilindro(cilindro));
      setMotivo("");
    }
    setAbierto(v);
  };

  const gas = cilindro.parameter_code;
  const exigirIncertidumbre = cilindro.incertidumbre !== null;
  const exigirValvula = cilindro.valvula_cga !== null;
  const revision = revisarDatos(datos, {
    gas,
    exigirIncertidumbre,
    exigirValvula,
  });
  const falta = faltante([
    [!sinCambios(datos, cilindro), "No cambiaste ningún dato."],
    ...revision.requisitos,
    requisitoMotivo(motivo, MOTIVO_MIN),
  ]);

  const guardar = async () => {
    setEnviando(true);
    try {
      await enviar(
        `/api/inventario/cilindros/${cilindro.cilindro_id}`,
        { ...revision.pedido, motivo },
        "PUT",
      );
      toast.success("Datos del cilindro guardados.");
      setAbierto(false);
      onEditado();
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
          <Pencil className="h-4 w-4" aria-hidden />
          Editar datos
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90svh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Datos del cilindro</DialogTitle>
          <DialogDescription>
            Corrige los datos del certificado y del cilindro. El gas no se
            cambia. La edición queda en la historia, con lo que cambió; no se
            anula: si te equivocaste, se edita de nuevo.
          </DialogDescription>
        </DialogHeader>
        <div className="grid items-start gap-4 sm:grid-cols-2">
          <CamposDatosCilindro
            prefijo="editar-cilindro"
            datos={datos}
            onCambio={setDatos}
            gas={gas}
            campoGas={
              <div className="grid gap-1.5">
                <span className="text-sm leading-none font-medium">Gas</span>
                <p className="flex h-9 items-center text-sm">
                  <ConSubindices texto={cilindro.gas} />
                </p>
              </div>
            }
            fechasMal={revision.fechasMal}
            presionesMal={revision.presionesMal}
            proveedores={proveedores}
            onProveedores={onProveedores}
            fabricantes={fabricantes}
            opcionales={{
              incertidumbre: !exigirIncertidumbre,
              valvula: !exigirValvula,
            }}
          />
          <CampoMotivo
            id="editar-cilindro-motivo"
            valor={motivo}
            onCambio={setMotivo}
            ayuda="Qué se corrige y de dónde sale el dato (al menos 10 caracteres)"
          />
        </div>
        <DialogFooter>
          <BotonInactivo
            onClick={guardar}
            disabled={enviando}
            motivoInactivo={falta}
          >
            {enviando && <Loader2 className="h-4 w-4 animate-spin" />}
            Guardar
          </BotonInactivo>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
