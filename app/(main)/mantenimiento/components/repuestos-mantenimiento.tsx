"use client";

import { Loader2, Package } from "lucide-react";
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
import { faltante, requisitoInstante } from "@/lib/faltante";
import type {
  AccionRepuesto,
  CatalogoInventario,
} from "@/lib/inventario/models";
import {
  ahoraBuenosAires,
  buenosAiresAIso,
  sitiosActivos,
} from "@/lib/inventario/presentacion";
import type { Repuesto } from "@/lib/inventario/repuestos/models";
import type { Mantenimiento } from "@/lib/mantenimiento/models";
import { CampoInstante } from "../../inventario/components/campos";
import { enviar } from "../../inventario/components/enviar-movimiento";
import {
  aLineas,
  type FilaRepuesto,
  faltaEnFilas,
  filaNueva,
  LineasRepuestos,
} from "./lineas-repuestos";

/**
 * Repuestos de un mantenimiento abierto, entre que se registró y que se
 * cierra: lo que se usó, lo que se le mandó después al service, lo que volvió.
 * Llevar y devolver son para el laboratorio o el service; en una estación los
 * repuestos se usan ahí.
 */
export default function RepuestosMantenimiento({
  mantenimiento,
  catalogo,
  repuestos,
  onRegistrado,
}: {
  mantenimiento: Mantenimiento;
  catalogo: CatalogoInventario;
  repuestos: Repuesto[];
  onRegistrado: () => void;
}) {
  const afuera =
    mantenimiento.sitio_tipo === "laboratorio" ||
    mantenimiento.sitio_tipo === "service_externo";
  const acciones: AccionRepuesto[] = afuera
    ? ["consumo", "llevar", "devolver"]
    : ["consumo"];
  const [abierto, setAbierto] = useState(false);
  const [instante, setInstante] = useState("");
  const [filas, setFilas] = useState<FilaRepuesto[]>([]);
  const [enviando, setEnviando] = useState(false);

  const iso = buenosAiresAIso(instante);
  const falta = faltante([
    requisitoInstante(iso),
    [filas.length > 0, "Agregá algún repuesto."],
    [
      faltaEnFilas(filas, acciones) === null,
      faltaEnFilas(filas, acciones) ?? "",
    ],
  ]);

  const abrir = (v: boolean) => {
    if (v) {
      setInstante(ahoraBuenosAires());
      setFilas([filaNueva(acciones[0])]);
    }
    setAbierto(v);
  };

  const registrar = async () => {
    setEnviando(true);
    try {
      await enviar(
        `/api/mantenimiento/${mantenimiento.mantenimiento_id}/repuestos`,
        { instante: iso, repuestos: aLineas(filas) },
      );
      toast.success("Repuestos registrados");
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
        <Button variant="outline" size="sm">
          <Package className="h-4 w-4" />
          Repuestos
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[92svh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>
            Repuestos del mantenimiento #{mantenimiento.mantenimiento_id}
          </DialogTitle>
          <DialogDescription>
            {afuera
              ? `Lo que se usó, lo que se le mandó a ${mantenimiento.sitio_nombre} y lo que volvió. Lo llevado queda pendiente hasta que se use o vuelva.`
              : "Lo que se usó: baja del stock del sitio de donde salió."}
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-4">
          <CampoInstante
            id="rep-instante"
            valor={instante}
            onCambio={setInstante}
          />
          <LineasRepuestos
            id="rep-lineas"
            filas={filas}
            onCambio={setFilas}
            repuestos={repuestos}
            sitios={sitiosActivos(catalogo.sitios)}
            acciones={acciones}
            sitioDelMantenimiento={mantenimiento.sitio_code}
          />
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
