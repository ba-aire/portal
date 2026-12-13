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
import { withBasePath } from "@/lib/base-path";
import { faltante, requisitoInstante, requisitoMotivo } from "@/lib/faltante";
import { type CatalogoInventario, MOTIVO_MIN } from "@/lib/inventario/models";
import {
  ahoraBuenosAires,
  buenosAiresAIso,
} from "@/lib/inventario/presentacion";
import { CampoInstante, CampoMotivo } from "./campos";

// marca y modelo viajan juntos en el valor del select: "THERMO|42i".
const SEP = "|";

/** Un número de un <input type="number">, o null si está vacío o es inválido. */
function numero(s: string): number | null {
  if (s.trim() === "") return null;
  const n = Number(s.replace(",", "."));
  return Number.isFinite(n) ? n : null;
}

/**
 * Da de alta un equipo: marca y modelo de dim.models, número de serie y su
 * configuración. No lo instala: un equipo nuevo entra una vez por año y se
 * instala después, como cualquier otro movimiento.
 */
export default function NuevoInstrumento({
  catalogo,
  onRegistrado,
}: {
  catalogo: CatalogoInventario;
  /** Con el id del equipo nuevo. Sin él, se abre su ficha. */
  onRegistrado?: (instrument_id: number) => void;
}) {
  const router = useRouter();
  const [abierto, setAbierto] = useState(false);
  const [modelo, setModelo] = useState("");
  const [serie, setSerie] = useState("");
  const [cadencia, setCadencia] = useState("");
  const [rango, setRango] = useState("");
  const [instante, setInstante] = useState("");
  const [motivo, setMotivo] = useState("");
  const [enviando, setEnviando] = useState(false);

  const abrir = (v: boolean) => {
    if (v) {
      setModelo("");
      setSerie("");
      setCadencia("");
      setRango("");
      setInstante(ahoraBuenosAires());
      setMotivo("");
    }
    setAbierto(v);
  };

  const iso = buenosAiresAIso(instante);
  const cadenciaSeg = numero(cadencia);
  const falta = faltante([
    [modelo !== "", "Elegí la marca y el modelo."],
    [serie.trim() !== "", "Escribí el número de serie."],
    requisitoInstante(iso),
    requisitoMotivo(motivo, MOTIVO_MIN),
  ]);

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
        }),
      });
      const cuerpo = await res.json().catch(() => null);
      if (!res.ok) throw new Error(cuerpo?.error ?? "Error al dar de alta");
      toast.success(
        "Equipo dado de alta. Para que mida, falta instalarlo en una estación.",
      );
      setAbierto(false);
      if (onRegistrado) onRegistrado(cuerpo.instrument_id);
      else router.push(`/inventario/equipos/${cuerpo.instrument_id}`);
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
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Alta de un equipo</DialogTitle>
          <DialogDescription>
            Un equipo que entra a la red: queda en el inventario sin instalar, y
            se instala después desde su ficha. Si el modelo no está en la lista,
            hay que agregarlo antes al catálogo de modelos (lo administra el
            área de datos).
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
            <Label htmlFor="alta-rango">Rango operativo</Label>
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
            equipo se puede dar de alta pero no instalar: todo lo que midiera
            quedaría inválido. El rango va en la unidad del parámetro.
          </p>
          <CampoInstante
            id="alta-instante"
            valor={instante}
            onCambio={setInstante}
          />
          <CampoMotivo
            id="alta-motivo"
            valor={motivo}
            onCambio={setMotivo}
            ayuda="De dónde viene el equipo: compra, préstamo, devolución de service (al menos 10 caracteres)"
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
