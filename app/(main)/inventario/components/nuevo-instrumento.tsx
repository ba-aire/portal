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
import {
  ACCION_EQUIPO,
  type CatalogoInventario,
  MOTIVO_MIN,
} from "@/lib/inventario/models";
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
 * rango. La cadencia no se pide: la base toma la del modelo (data V35,
 * BAIRE-160). No lo instala: un equipo nuevo entra una vez por año y se ubica
 * después, como cualquier otro movimiento.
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
  const [rango, setRango] = useState("");
  const [instante, setInstante] = useState("");
  const [motivo, setMotivo] = useState("");
  const [enviando, setEnviando] = useState(false);

  const abrir = (v: boolean) => {
    if (v) {
      setModelo("");
      setSerie("");
      setRango("");
      setInstante(ahoraBuenosAires());
      setMotivo("");
    }
    setAbierto(v);
  };

  const iso = buenosAiresAIso(instante);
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
          rango_operativo: numero(rango),
          instante: iso,
          motivo,
        }),
      });
      const cuerpo = await res.json().catch(() => null);
      if (!res.ok) throw new Error(cuerpo?.error ?? "Error al dar de alta");
      toast.success(
        `Equipo dado de alta. Para ponerlo a medir, «${ACCION_EQUIPO}».`,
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
        <BotonPrincipal texto="Dar de alta" />
      </DialogTrigger>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Alta de un equipo</DialogTitle>
          <DialogDescription>
            Un equipo que entra a la red: queda en el inventario sin ubicar, y
            se ubica después desde su ficha. Si el modelo no está en la lista,
            hay que agregarlo antes al catálogo de modelos (lo administra el
            área de datos).
          </DialogDescription>
        </DialogHeader>
        <div className="grid items-start gap-4 sm:grid-cols-2">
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
            <Label htmlFor="alta-rango">Rango operativo</Label>
            <Input
              id="alta-rango"
              type="number"
              min={0}
              inputMode="decimal"
              value={rango}
              onChange={(e) => setRango(e.target.value)}
              aria-describedby="alta-rango-ayuda"
            />
            <p id="alta-rango-ayuda" className="text-xs text-muted-foreground">
              En la unidad del parámetro. Vacío si no tiene.
            </p>
          </div>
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
