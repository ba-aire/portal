"use client";

import { FileUp, Loader2 } from "lucide-react";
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
import type { Cilindro } from "@/lib/inventario/cilindros/models";
import { MOTIVO_MIN } from "@/lib/inventario/models";
import { CampoMotivo } from "../../components/campos";
import { enviar, formularioConPdf } from "../../components/enviar-movimiento";
import { CampoPdf, problemaDelPdf } from "./campo-pdf";

/**
 * Adjunta el PDF del certificado de un cilindro. Si ya tenía uno, el nuevo
 * pasa a ser el que se muestra; el anterior queda guardado en la base. El PDF
 * no cambia los datos del certificado (número, fechas): esos son los del alta.
 */
export default function AdjuntarCertificado({
  cilindro,
  onAdjuntado,
}: {
  cilindro: Cilindro;
  onAdjuntado: () => void;
}) {
  const [abierto, setAbierto] = useState(false);
  const [pdf, setPdf] = useState<File | null>(null);
  const [motivo, setMotivo] = useState("");
  const [enviando, setEnviando] = useState(false);
  const reemplaza = cilindro.certificado_documento_id !== null;

  const abrir = (v: boolean) => {
    if (v) {
      setPdf(null);
      setMotivo("");
    }
    setAbierto(v);
  };

  const falta = faltante([
    [pdf !== null, "Elegí el PDF del certificado."],
    [pdf === null || !problemaDelPdf(pdf), (pdf && problemaDelPdf(pdf)) ?? ""],
    requisitoMotivo(motivo, MOTIVO_MIN),
  ]);

  const adjuntar = async () => {
    setEnviando(true);
    try {
      await enviar(
        `/api/inventario/cilindros/${cilindro.cilindro_id}/certificado`,
        formularioConPdf({ motivo }, pdf),
      );
      toast.success("Certificado adjuntado");
      setAbierto(false);
      onAdjuntado();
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
          <FileUp className="h-4 w-4" />
          {reemplaza ? "Reemplazar el PDF" : "Adjuntar el PDF"}
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>
            Certificado {cilindro.certificado} · cilindro{" "}
            {cilindro.numero_cilindro}
          </DialogTitle>
          <DialogDescription>
            {reemplaza
              ? "El PDF nuevo pasa a ser el que se muestra; el anterior queda guardado."
              : "El PDF del certificado de este cilindro, hasta 10 MB."}
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-4">
          <CampoPdf
            id="certificado-pdf"
            archivo={pdf}
            onCambio={setPdf}
            etiqueta="PDF del certificado"
          />
          <CampoMotivo
            id="certificado-motivo"
            valor={motivo}
            onCambio={setMotivo}
            ayuda={
              reemplaza
                ? "Por qué se reemplaza (al menos 10 caracteres)"
                : "De dónde sale el PDF (al menos 10 caracteres)"
            }
          />
        </div>
        <DialogFooter>
          <BotonInactivo
            onClick={adjuntar}
            disabled={enviando}
            motivoInactivo={falta}
          >
            {enviando && <Loader2 className="h-4 w-4 animate-spin" />}
            Adjuntar
          </BotonInactivo>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
