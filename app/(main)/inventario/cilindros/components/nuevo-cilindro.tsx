"use client";

import { Loader2, Plus } from "lucide-react";
import { useRouter } from "next/navigation";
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
import { Input } from "@/components/ui/input";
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
  GASES_CILINDRO,
  UNIDADES_CILINDRO,
} from "@/lib/inventario/cilindros/models";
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
import { CampoProveedor } from "../../components/proveedores";
import { CampoPdf, problemaDelPdf } from "./campo-pdf";

const NOMBRE_GAS: Record<(typeof GASES_CILINDRO)[number], string> = {
  co: "CO",
  no: "NO",
  so2: "SO₂",
};

/** Un número escrito con coma o punto, o null si está vacío o es inválido. */
function numero(s: string): number | null {
  if (s.trim() === "") return null;
  const n = Number(s.replace(",", "."));
  return Number.isFinite(n) ? n : null;
}

/**
 * Da de alta un cilindro que llega: queda en el sitio que se elija, sin
 * conectar. El PDF del certificado es opcional (se puede adjuntar después
 * desde su ficha). Al terminar, abre la ficha del cilindro nuevo.
 */
export default function NuevoCilindro({
  catalogo,
  proveedores,
  onProveedores,
}: {
  catalogo: CatalogoInventario;
  proveedores: Proveedor[];
  /** Recarga los proveedores después de dar de alta uno desde el formulario. */
  onProveedores: () => void;
}) {
  const router = useRouter();
  const [abierto, setAbierto] = useState(false);
  const [numeroCilindro, setNumeroCilindro] = useState("");
  const [gas, setGas] = useState("");
  const [concentracion, setConcentracion] = useState("");
  const [unidad, setUnidad] = useState<string>("ppm");
  const [certificado, setCertificado] = useState("");
  const [certificadoEl, setCertificadoEl] = useState("");
  const [venceEl, setVenceEl] = useState("");
  const [proveedor, setProveedor] = useState<number | null>(null);
  const [sitio, setSitio] = useState("");
  const [instante, setInstante] = useState("");
  const [pdf, setPdf] = useState<File | null>(null);
  const [motivo, setMotivo] = useState("");
  const [enviando, setEnviando] = useState(false);

  const abrir = (v: boolean) => {
    if (v) {
      setNumeroCilindro("");
      setGas("");
      setConcentracion("");
      setUnidad("ppm");
      setCertificado("");
      setCertificadoEl("");
      setVenceEl("");
      setProveedor(null);
      setSitio("");
      setInstante(ahoraBuenosAires());
      setPdf(null);
      setMotivo("");
    }
    setAbierto(v);
  };

  const iso = buenosAiresAIso(instante);
  const conc = numero(concentracion);
  const fechasMal =
    certificadoEl !== "" && venceEl !== "" && venceEl <= certificadoEl;
  const pdfMal = pdf ? problemaDelPdf(pdf) : null;
  const falta = faltante([
    [numeroCilindro.trim() !== "", "Escribí el número de cilindro."],
    [gas !== "", "Elegí el gas."],
    [conc !== null, "Escribí la concentración."],
    [
      conc === null || conc > 0,
      "La concentración tiene que ser mayor que cero.",
    ],
    [certificado.trim() !== "", "Escribí el número de certificado."],
    [certificadoEl !== "", "Falta la fecha del certificado."],
    [venceEl !== "", "Falta la fecha de vencimiento."],
    [
      !fechasMal,
      "El vencimiento tiene que ser posterior a la fecha del certificado.",
    ],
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
          {
            numero_cilindro: numeroCilindro,
            gas,
            concentracion: conc,
            unidad,
            certificado,
            certificado_el: certificadoEl,
            vence_el: venceEl,
            proveedor_id: proveedor,
            sitio,
            instante: iso,
            motivo,
          },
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
        <Button variant="outline">
          <Plus className="h-4 w-4" />
          Dar de alta
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Alta de un cilindro</DialogTitle>
          <DialogDescription>
            Un cilindro de gas patrón que llega, con los datos de su
            certificado. Queda en el sitio que elijas, sin conectar: se conecta
            después, desde su ficha. Si vuelve recargado, es un alta nueva con
            el mismo número (el anterior tiene que estar dado de baja).
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="grid gap-1.5">
            <Label htmlFor="cilindro-numero">Número de cilindro</Label>
            <Input
              id="cilindro-numero"
              value={numeroCilindro}
              onChange={(e) => setNumeroCilindro(e.target.value)}
              placeholder="El grabado en el cilindro"
            />
          </div>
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
          <div className="grid gap-1.5">
            <Label htmlFor="cilindro-concentracion">
              Concentración certificada
            </Label>
            <div className="flex gap-2">
              <Input
                id="cilindro-concentracion"
                inputMode="decimal"
                value={concentracion}
                onChange={(e) => setConcentracion(e.target.value)}
                className="min-w-0 flex-1"
              />
              <Select value={unidad} onValueChange={setUnidad}>
                <SelectTrigger className="w-24" aria-label="Unidad">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {UNIDADES_CILINDRO.map((u) => (
                    <SelectItem key={u} value={u}>
                      {u}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="cilindro-certificado">Número de certificado</Label>
            <Input
              id="cilindro-certificado"
              value={certificado}
              onChange={(e) => setCertificado(e.target.value)}
            />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="cilindro-certificado-el">Certificado el</Label>
            <Input
              id="cilindro-certificado-el"
              type="date"
              value={certificadoEl}
              onChange={(e) => setCertificadoEl(e.target.value)}
            />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="cilindro-vence-el">Vence el</Label>
            <Input
              id="cilindro-vence-el"
              type="date"
              value={venceEl}
              onChange={(e) => setVenceEl(e.target.value)}
              aria-invalid={fechasMal || undefined}
              aria-describedby={fechasMal ? "cilindro-fechas-mal" : undefined}
            />
            {fechasMal && (
              <p id="cilindro-fechas-mal" className="text-xs text-red-700">
                Tiene que ser posterior a la certificación.
              </p>
            )}
          </div>
          <CampoProveedor
            id="cilindro-proveedor"
            proveedores={proveedores}
            rubro="cilindros"
            valor={proveedor}
            onCambio={setProveedor}
            onNuevo={onProveedores}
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
