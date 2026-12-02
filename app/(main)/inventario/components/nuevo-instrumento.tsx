"use client";

import { Loader2, Plus } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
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
import { withBasePath } from "@/lib/base-path";
import { type CatalogoInventario, MOTIVO_MIN } from "@/lib/inventario/models";
import {
  ahoraBuenosAires,
  buenosAiresAIso,
} from "@/lib/inventario/presentacion";
import { CampoInstante, CampoMotivo, CamposLugar } from "./campos";

// marca y modelo viajan juntos en el valor del select: "THERMO|42i".
const SEP = "|";

/** Un número de un <input type="number">, o null si está vacío o es inválido. */
function numero(s: string): number | null {
  if (s.trim() === "") return null;
  const n = Number(s.replace(",", "."));
  return Number.isFinite(n) ? n : null;
}

/**
 * Da de alta un instrumento: marca y modelo de dim.models, número de serie y su
 * configuración. Por defecto también lo instala, en el mismo instante y en la
 * misma transacción: es el caso de siempre (llega a la cabina y se enchufa).
 */
export default function NuevoInstrumento({
  catalogo,
  onRegistrado,
}: {
  catalogo: CatalogoInventario;
  onRegistrado: () => void;
}) {
  const [abierto, setAbierto] = useState(false);
  const [modelo, setModelo] = useState("");
  const [serie, setSerie] = useState("");
  const [cadencia, setCadencia] = useState("");
  const [rango, setRango] = useState("");
  const [instalar, setInstalar] = useState(true);
  const [estacion, setEstacion] = useState("");
  const [measurement, setMeasurement] = useState("");
  const [instante, setInstante] = useState("");
  const [motivo, setMotivo] = useState("");
  const [enviando, setEnviando] = useState(false);

  const abrir = (v: boolean) => {
    if (v) {
      setModelo("");
      setSerie("");
      setCadencia("");
      setRango("");
      setInstalar(true);
      setEstacion("");
      setMeasurement("");
      setInstante(ahoraBuenosAires());
      setMotivo("");
    }
    setAbierto(v);
  };

  const iso = buenosAiresAIso(instante);
  const cadenciaSeg = numero(cadencia);
  const completo =
    modelo !== "" &&
    serie.trim() !== "" &&
    iso !== null &&
    motivo.trim().length >= MOTIVO_MIN &&
    (!instalar ||
      (cadenciaSeg !== null && estacion !== "" && measurement !== ""));

  const registrar = async () => {
    const [marca, nombreModelo] = modelo.split(SEP);
    setEnviando(true);
    try {
      const res = await fetch(withBasePath("/api/inventario/instrumentos"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          marca,
          modelo: nombreModelo,
          serie,
          cadencia_seg: cadenciaSeg,
          rango_operativo: numero(rango),
          instante: iso,
          motivo,
          instalar_en: instalar
            ? { station_code: estacion, measurement }
            : null,
        }),
      });
      const cuerpo = await res.json().catch(() => null);
      if (!res.ok) throw new Error(cuerpo?.error ?? "Error al dar de alta");
      toast.success(
        instalar
          ? "Instrumento dado de alta e instalado"
          : "Instrumento dado de alta",
      );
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
        <Button>
          <Plus className="h-4 w-4" />
          Nuevo instrumento
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Nuevo instrumento</DialogTitle>
          <DialogDescription>
            Un aparato que entra a la red. Si el modelo no está en la lista, hay
            que agregarlo al catálogo de modelos antes (lo administra el área de
            datos).
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="grid gap-1.5">
            <Label htmlFor="alta-modelo">Marca y modelo</Label>
            <Select value={modelo} onValueChange={setModelo}>
              <SelectTrigger id="alta-modelo">
                <SelectValue placeholder="Elegir" />
              </SelectTrigger>
              <SelectContent>
                {catalogo.modelos.map((m) => (
                  <SelectItem
                    key={`${m.marca}${SEP}${m.modelo}`}
                    value={`${m.marca}${SEP}${m.modelo}`}
                  >
                    {m.marca} {m.modelo}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="alta-serie">Número de serie</Label>
            <Input
              id="alta-serie"
              value={serie}
              onChange={(e) => setSerie(e.target.value)}
            />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="alta-cadencia">Cadencia (segundos)</Label>
            <Input
              id="alta-cadencia"
              type="number"
              min={1}
              inputMode="decimal"
              value={cadencia}
              onChange={(e) => setCadencia(e.target.value)}
            />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="alta-rango">
              Rango operativo (unidad del parámetro)
            </Label>
            <Input
              id="alta-rango"
              type="number"
              min={0}
              inputMode="decimal"
              value={rango}
              onChange={(e) => setRango(e.target.value)}
            />
          </div>
          <p className="text-xs text-muted-foreground sm:col-span-2">
            La cadencia es cada cuántos segundos emite una lectura. Sin ella el
            instrumento se puede dar de alta pero no instalar: todo lo que
            midiera quedaría inválido.
          </p>
          <div className="flex items-center gap-2 sm:col-span-2">
            <Checkbox
              id="alta-instalar"
              checked={instalar}
              onCheckedChange={(v) => setInstalar(v === true)}
            />
            <Label htmlFor="alta-instalar">
              Instalarlo ya, en el mismo instante
            </Label>
          </div>
          {instalar && (
            <CamposLugar
              catalogo={catalogo}
              estacion={estacion}
              measurement={measurement}
              onEstacion={setEstacion}
              onMeasurement={setMeasurement}
              prefijo="alta"
            />
          )}
          <CampoInstante
            id="alta-instante"
            valor={instante}
            onCambio={setInstante}
          />
          <CampoMotivo
            id="alta-motivo"
            valor={motivo}
            onCambio={setMotivo}
            ayuda="De dónde viene el aparato, quién lo instaló (al menos 10 caracteres)"
          />
        </div>
        <DialogFooter>
          <Button onClick={registrar} disabled={enviando || !completo}>
            {enviando && <Loader2 className="h-4 w-4 animate-spin" />}
            Dar de alta
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
