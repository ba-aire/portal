"use client";

import { Loader2 } from "lucide-react";
import { useRouter } from "next/navigation";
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
import { BotonDarDeAlta } from "../../components/boton-alta";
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
  const [incertidumbre, setIncertidumbre] = useState("");
  const [nox, setNox] = useState("");
  const [noxIncertidumbre, setNoxIncertidumbre] = useState("");
  const [valvula, setValvula] = useState("");
  const [presionLlenado, setPresionLlenado] = useState("");
  const [presionMinima, setPresionMinima] = useState("");
  const [volumen, setVolumen] = useState("");
  const [numeroParte, setNumeroParte] = useState("");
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
      setIncertidumbre("");
      setNox("");
      setNoxIncertidumbre("");
      setValvula("");
      setPresionLlenado("");
      setPresionMinima("");
      setVolumen("");
      setNumeroParte("");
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
  const inc = numero(incertidumbre);
  // El NOx solo se pide (y solo se manda) en un cilindro de NO.
  const esNo = gas === "no";
  const noxN = esNo ? numero(nox) : null;
  const noxInc = esNo ? numero(noxIncertidumbre) : null;
  const llenado = numero(presionLlenado);
  const minima = numero(presionMinima);
  const vol = numero(volumen);
  const valvulaOk = /^\d{3}$/.test(valvula.trim());
  const presionesMal = llenado !== null && minima !== null && minima >= llenado;
  /** Escrito y no es un número mayor que cero. */
  const mal = (texto: string, n: number | null) =>
    texto.trim() !== "" && (n === null || n <= 0);
  const porcentajeMal = (texto: string, n: number | null) =>
    mal(texto, n) || (n !== null && n >= 100);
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
    [inc !== null, "Escribí la incertidumbre de la concentración, en %."],
    [
      !porcentajeMal(incertidumbre, inc),
      "La incertidumbre tiene que ser mayor que 0 y menor que 100 %.",
    ],
    [
      !esNo || !mal(nox, noxN),
      "La concentración de NOx tiene que ser mayor que cero.",
    ],
    [
      !esNo || !porcentajeMal(noxIncertidumbre, noxInc),
      "La incertidumbre del NOx tiene que ser mayor que 0 y menor que 100 %.",
    ],
    [
      noxInc === null || noxN !== null,
      "La incertidumbre del NOx va con su concentración: escribí el NOx.",
    ],
    [certificado.trim() !== "", "Escribí el número de certificado."],
    [certificadoEl !== "", "Falta la fecha del certificado."],
    [venceEl !== "", "Falta la fecha de vencimiento."],
    [
      !fechasMal,
      "El vencimiento tiene que ser posterior a la fecha del certificado.",
    ],
    [valvulaOk, "Escribí la válvula: el número CGA de tres cifras."],
    [
      !mal(presionLlenado, llenado),
      "La presión de llenado tiene que ser mayor que cero.",
    ],
    [
      !mal(presionMinima, minima),
      "La presión mínima de uso tiene que ser mayor que cero.",
    ],
    [
      !presionesMal,
      "La presión mínima de uso tiene que ser menor que la de llenado.",
    ],
    [!mal(volumen, vol), "El volumen tiene que ser mayor que cero."],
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
            incertidumbre: inc,
            nox_concentracion: noxN,
            nox_incertidumbre: noxInc,
            certificado,
            certificado_el: certificadoEl,
            vence_el: venceEl,
            proveedor_id: proveedor,
            valvula_cga: valvula.trim(),
            presion_llenado_psig: llenado,
            presion_minima_psig: minima,
            volumen_ft3: vol,
            numero_parte: numeroParte.trim() || null,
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
        <BotonDarDeAlta />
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
        <div className="grid items-start gap-4 sm:grid-cols-2">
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
          <CampoNumero
            id="cilindro-incertidumbre"
            etiqueta="Incertidumbre"
            unidad="%"
            valor={incertidumbre}
            onCambio={setIncertidumbre}
            ayuda="La del certificado: el «± 1 %» de la concentración."
          />
          {esNo && (
            <>
              <CampoNumero
                id="cilindro-nox"
                etiqueta="NOx (opcional)"
                unidad={unidad}
                valor={nox}
                onCambio={setNox}
                ayuda="El NOx total del certificado."
              />
              <CampoNumero
                id="cilindro-nox-incertidumbre"
                etiqueta="Incertidumbre del NOx (opcional)"
                unidad="%"
                valor={noxIncertidumbre}
                onCambio={setNoxIncertidumbre}
                ayuda="Sin ella, el NOx queda de referencia."
              />
            </>
          )}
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
          <div className="grid gap-1.5">
            <Label htmlFor="cilindro-valvula">Válvula (CGA)</Label>
            <Input
              id="cilindro-valvula"
              inputMode="numeric"
              maxLength={3}
              value={valvula}
              onChange={(e) => setValvula(e.target.value)}
              placeholder="350, 660"
              aria-describedby="cilindro-valvula-ayuda"
            />
            <p
              id="cilindro-valvula-ayuda"
              className="text-xs text-muted-foreground"
            >
              El número de la conexión, en el certificado.
            </p>
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="cilindro-numero-parte">
              Número de parte (opcional)
            </Label>
            <Input
              id="cilindro-numero-parte"
              value={numeroParte}
              onChange={(e) => setNumeroParte(e.target.value)}
              className="font-mono"
            />
          </div>
          <CampoNumero
            id="cilindro-presion-llenado"
            etiqueta="Presión de llenado (opcional)"
            unidad="psig"
            valor={presionLlenado}
            onCambio={setPresionLlenado}
          />
          <CampoNumero
            id="cilindro-presion-minima"
            etiqueta="Presión mínima de uso (opcional)"
            unidad="psig"
            valor={presionMinima}
            onCambio={setPresionMinima}
            error={
              presionesMal
                ? "Tiene que ser menor que la de llenado."
                : undefined
            }
          />
          <CampoNumero
            id="cilindro-volumen"
            etiqueta="Volumen (opcional)"
            unidad="ft³"
            valor={volumen}
            onCambio={setVolumen}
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

/** Un número con su unidad al lado, su ayuda y su error debajo. */
function CampoNumero({
  id,
  etiqueta,
  unidad,
  valor,
  onCambio,
  ayuda,
  error,
}: {
  id: string;
  etiqueta: string;
  unidad: string;
  valor: string;
  onCambio: (v: string) => void;
  ayuda?: string;
  error?: string;
}) {
  const nota = error ?? ayuda;
  return (
    <div className="grid content-start gap-1.5">
      <Label htmlFor={id}>{etiqueta}</Label>
      <div className="flex items-center gap-2">
        <Input
          id={id}
          inputMode="decimal"
          value={valor}
          onChange={(e) => onCambio(e.target.value)}
          className="min-w-0 flex-1"
          aria-invalid={error ? true : undefined}
          aria-describedby={nota ? `${id}-nota` : undefined}
        />
        <span className="w-10 shrink-0 text-sm text-muted-foreground">
          {unidad}
        </span>
      </div>
      {nota && (
        <p
          id={`${id}-nota`}
          className={
            error ? "text-xs text-red-700" : "text-xs text-muted-foreground"
          }
        >
          {nota}
        </p>
      )}
    </div>
  );
}
