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
import { faltante } from "@/lib/faltante";
import type { Mantenimiento } from "@/lib/mantenimiento/models";
import {
  CampoPdf,
  problemaDelPdf,
} from "../../inventario/cilindros/components/campo-pdf";
import {
  enviar,
  formularioConPdf,
} from "../../inventario/components/enviar-movimiento";

/** Adjuntar un PDF a un mantenimiento: el informe del service, el remito. */
export default function AdjuntarDocumento({
  mantenimiento,
  onAdjuntado,
}: {
  mantenimiento: Mantenimiento;
  onAdjuntado: () => void;
}) {
  const [abierto, setAbierto] = useState(false);
  const [pdf, setPdf] = useState<File | null>(null);
  const [enviando, setEnviando] = useState(false);

  const falta = faltante([
    [pdf !== null, "Elegí el PDF."],
    [pdf === null || !problemaDelPdf(pdf), (pdf && problemaDelPdf(pdf)) ?? ""],
  ]);

  const adjuntar = async () => {
    setEnviando(true);
    try {
      await enviar(
        `/api/mantenimiento/${mantenimiento.mantenimiento_id}/documentos`,
        formularioConPdf({}, pdf),
      );
      toast.success("PDF adjuntado");
      setAbierto(false);
      onAdjuntado();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Error inesperado");
    } finally {
      setEnviando(false);
    }
  };

  return (
    <Dialog
      open={abierto}
      onOpenChange={(v) => {
        if (v) setPdf(null);
        setAbierto(v);
      }}
    >
      <DialogTrigger asChild>
        <Button variant="ghost" size="sm">
          <FileUp className="h-4 w-4" />
          Adjuntar un PDF
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            Adjuntar un PDF al mantenimiento #{mantenimiento.mantenimiento_id}
          </DialogTitle>
          <DialogDescription>
            El informe del service, el remito, la planilla de la calibración.
            Hasta 10 MB. Queda guardado en la base.
          </DialogDescription>
        </DialogHeader>
        <CampoPdf
          id="mant-pdf"
          archivo={pdf}
          onCambio={setPdf}
          etiqueta="PDF"
        />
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
