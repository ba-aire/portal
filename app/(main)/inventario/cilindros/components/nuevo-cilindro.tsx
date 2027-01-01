"use client";

import { Loader2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { BotonInactivo } from "@/components/boton-inactivo";
import { BotonPrincipal } from "@/components/boton-principal";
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
import { faltante, requisitoInstante, requisitoMotivo } from "@/lib/faltante";
import {
  datosVacios,
  revisarDatos,
} from "@/lib/inventario/cilindros/formulario";
import { GASES_CILINDRO } from "@/lib/inventario/cilindros/models";
import { type CatalogoInventario, MOTIVO_MIN } from "@/lib/inventario/models";
import {
  ahoraBuenosAires,
  buenosAiresAIso,
  sitiosActivos,
} from "@/lib/inventario/presentacion";
import type { Proveedor } from "@/lib/inventario/proveedores/models";
import {
  CampoInstante,
  CampoMotivo,
  CampoSitio,
} from "../../components/campos";
import { enviar, formularioConPdf } from "../../components/enviar-movimiento";
import { CampoPdf, problemaDelPdf } from "./campo-pdf";
import { CamposDatosCilindro } from "./campos-datos";

const NOMBRE_GAS: Record<(typeof GASES_CILINDRO)[number], string> = {
  co: "CO",
  no: "NO",
  so2: "SO₂",
};

/**
 * Da de alta un cilindro que llega: queda en el sitio que se elija, sin
 * conectar. El PDF del certificado es opcional (se puede adjuntar después
 * desde su ficha). Al terminar, abre la ficha del cilindro nuevo.
 */
export default function NuevoCilindro({
  catalogo,
  proveedores,
  onProveedores,
  fabricantes,
}: {
  catalogo: CatalogoInventario;
  proveedores: Proveedor[];
  /** Recarga los proveedores después de dar de alta uno desde el formulario. */
  onProveedores: () => void;
  /** Los fabricantes ya escritos, para sugerirlos. */
  fabricantes: string[];
}) {
  const router = useRouter();
  const [abierto, setAbierto] = useState(false);
  const [datos, setDatos] = useState(datosVacios);
  const [gas, setGas] = useState("");
  const [sitio, setSitio] = useState("");
  const [instante, setInstante] = useState("");
  const [pdf, setPdf] = useState<File | null>(null);
  const [motivo, setMotivo] = useState("");
  const [enviando, setEnviando] = useState(false);

  const abrir = (v: boolean) => {
    if (v) {
      setDatos(datosVacios());
      setGas("");
      setSitio("");
      setInstante(ahoraBuenosAires());
      setPdf(null);
      setMotivo("");
    }
    setAbierto(v);
  };

  const iso = buenosAiresAIso(instante);
  const revision = revisarDatos(datos, { gas });
  const pdfMal = pdf ? problemaDelPdf(pdf) : null;
  const [primero, ...resto] = revision.requisitos;
  const falta = faltante([
    primero,
    [gas !== "", "Elegí el gas."],
    ...resto,
    [sitio !== "", "Elegí dónde queda."],
    requisitoInstante(iso),
    [!pdfMal, `El PDF no sirve: ${pdfMal ?? ""}`],
    requisitoMotivo(motivo, MOTIVO_MIN),
  ]);

  const registrar = async () => {
    setEnviando(true);
    try {
      const r = await enviar<{ cilindro_id: number }>(
        "/api/inventario/cilindros",
        formularioConPdf(
          { ...revision.pedido, gas, sitio, instante: iso, motivo },
          pdf,
        ),
      );
      toast.success(
        "Cilindro dado de alta. Para usarlo, falta conectarlo en su estación.",
      );
      setAbierto(false);
      router.push(`/inventario/cilindros/${r.cilindro_id}`);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Error inesperado");
    } finally {
      setEnviando(false);
    }
  };

  return (
    <Dialog open={abierto} onOpenChange={abrir}>
      <DialogTrigger asChild>
        <BotonPrincipal texto="Dar de alta" />
      </DialogTrigger>
      <DialogContent className="max-h-[90svh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Alta de un cilindro</DialogTitle>
          <DialogDescription>
            Un cilindro de gas patrón que llega, con los datos de su
            certificado. Queda en el sitio que elijas, sin conectar: se conecta
            después, desde su ficha. Si vuelve recargado, es un alta nueva con
            el mismo número (el anterior tiene que estar dado de baja).
          </DialogDescription>
        </DialogHeader>
        <div className="grid items-start gap-4 sm:grid-cols-2">
          <CamposDatosCilindro
            prefijo="cilindro"
            datos={datos}
            onCambio={setDatos}
            gas={gas}
            campoGas={
              <div className="grid gap-1.5">
                <Label htmlFor="cilindro-gas">Gas</Label>
                <Select value={gas} onValueChange={setGas}>
                  <SelectTrigger id="cilindro-gas">
                    <SelectValue placeholder="Elegir" />
                  </SelectTrigger>
                  <SelectContent>
                    {GASES_CILINDRO.map((g) => (
                      <SelectItem key={g} value={g}>
                        {NOMBRE_GAS[g]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            }
            fechasMal={revision.fechasMal}
            presionesMal={revision.presionesMal}
            proveedores={proveedores}
            onProveedores={onProveedores}
            fabricantes={fabricantes}
          />
          <CampoSitio
            id="cilindro-sitio"
            sitios={sitiosActivos(catalogo.sitios)}
            valor={sitio}
            onCambio={setSitio}
            etiqueta="Dónde queda"
          />
          <CampoInstante
            id="cilindro-instante"
            valor={instante}
            onCambio={setInstante}
            etiqueta="Fecha y hora de llegada (Buenos Aires)"
          />
          <CampoPdf
            id="cilindro-pdf"
            archivo={pdf}
            onCambio={setPdf}
            etiqueta="PDF del certificado (opcional)"
          />
          <CampoMotivo
            id="cilindro-motivo"
            valor={motivo}
            onCambio={setMotivo}
            ayuda="De dónde viene y cómo se sabe (al menos 10 caracteres)"
          />
        </div>
        <DialogFooter>
          <BotonInactivo
            onClick={registrar}
            disabled={enviando}
            motivoInactivo={falta}
          >
            {enviando && <Loader2 className="h-4 w-4 animate-spin" />}
            Dar de alta
          </BotonInactivo>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
