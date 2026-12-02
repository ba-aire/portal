"use client";

import { ArrowRightLeft, Loader2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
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
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { withBasePath } from "@/lib/base-path";
import {
  type CatalogoInventario,
  type Instrumento,
  MOTIVO_MIN,
  type TipoMovimiento,
} from "@/lib/inventario/models";
import {
  ahoraBuenosAires,
  buenosAiresAIso,
  ETIQUETA_TIPO,
  nombreAparato,
  nombreLugar,
} from "@/lib/inventario/presentacion";
import { CampoInstante, CampoMotivo, CamposLugar } from "./campos";

const AYUDA: Record<TipoMovimiento, string> = {
  instalacion:
    "El instrumento empieza a medir en esa cabina: los minutos desde ese instante se le atribuyen.",
  mudanza:
    "Sale de su cabina y entra en la otra en el mismo instante. Para un traslado con días de taller en el medio, registrar un retiro y después una instalación.",
  retiro:
    "Sale de su cabina (a taller, a depósito). Los minutos desde ese instante quedan sin atribuir hasta que se instale otro.",
};

/**
 * Instala, muda o retira un instrumento. Qué se puede hacer depende de dónde
 * está: uno instalado se muda o se retira; uno sin instalar se instala.
 */
export default function RegistrarMovimiento({
  instrumento,
  catalogo,
  onRegistrado,
}: {
  instrumento: Instrumento;
  catalogo: CatalogoInventario;
  onRegistrado: () => void;
}) {
  const instalado = instrumento.station_code !== null;
  const tipos: TipoMovimiento[] = instalado
    ? ["mudanza", "retiro"]
    : ["instalacion"];

  const [abierto, setAbierto] = useState(false);
  const [tipo, setTipo] = useState<TipoMovimiento>(tipos[0]);
  const [estacion, setEstacion] = useState("");
  const [measurement, setMeasurement] = useState(instrumento.measurement ?? "");
  const [instante, setInstante] = useState("");
  const [motivo, setMotivo] = useState("");
  const [enviando, setEnviando] = useState(false);

  const abrir = (v: boolean) => {
    if (v) {
      setTipo(tipos[0]);
      setEstacion("");
      setMeasurement(instrumento.measurement ?? "");
      setInstante(ahoraBuenosAires());
      setMotivo("");
    }
    setAbierto(v);
  };

  const conDestino = tipo !== "retiro";
  const iso = buenosAiresAIso(instante);
  const completo =
    iso !== null &&
    motivo.trim().length >= MOTIVO_MIN &&
    (!conDestino || (estacion !== "" && measurement !== ""));

  const registrar = async () => {
    setEnviando(true);
    try {
      const res = await fetch(withBasePath("/api/inventario/movimientos"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tipo,
          instrument_id: instrumento.instrument_id,
          ...(conDestino
            ? { destino: { station_code: estacion, measurement } }
            : {}),
          instante: iso,
          motivo,
        }),
      });
      const cuerpo = await res.json().catch(() => null);
      if (!res.ok) throw new Error(cuerpo?.error ?? "Error al registrar");
      toast.success(
        `${ETIQUETA_TIPO[tipo]} registrada (#${cuerpo.movimiento_id})`,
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
        <Button variant="ghost" size="sm">
          <ArrowRightLeft className="h-4 w-4" />
          {instalado ? "Mudar o retirar" : "Instalar"}
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>{nombreAparato(instrumento)}</DialogTitle>
          <DialogDescription>
            {instalado && instrumento.station_code && instrumento.measurement
              ? `Hoy en ${nombreLugar(
                  {
                    station_code: instrumento.station_code,
                    measurement: instrumento.measurement,
                  },
                  catalogo.estaciones,
                )}.`
              : "Hoy no está instalado en ninguna cabina."}{" "}
            {AYUDA[tipo]}
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-4 sm:grid-cols-2">
          {tipos.length > 1 && (
            <div className="grid gap-1.5 sm:col-span-2">
              <Label htmlFor="movimiento-tipo">Movimiento</Label>
              <Select
                value={tipo}
                onValueChange={(v) => setTipo(v as TipoMovimiento)}
              >
                <SelectTrigger id="movimiento-tipo">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {tipos.map((t) => (
                    <SelectItem key={t} value={t}>
                      {ETIQUETA_TIPO[t]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}
          {conDestino && (
            <CamposLugar
              catalogo={catalogo}
              estacion={estacion}
              measurement={measurement}
              onEstacion={setEstacion}
              onMeasurement={setMeasurement}
              prefijo="movimiento"
            />
          )}
          <CampoInstante
            id="movimiento-instante"
            valor={instante}
            onCambio={setInstante}
          />
          <p className="text-xs text-muted-foreground sm:col-span-2">
            Los movimientos de un instrumento van en orden: no se registra uno
            anterior a su último movimiento. Si el instante es pasado, los
            minutos desde entonces se recalculan solos.
          </p>
          <CampoMotivo
            id="movimiento-motivo"
            valor={motivo}
            onCambio={setMotivo}
            ayuda="Qué pasó y cómo se sabe (al menos 10 caracteres)"
          />
        </div>
        <DialogFooter>
          <Button onClick={registrar} disabled={enviando || !completo}>
            {enviando && <Loader2 className="h-4 w-4 animate-spin" />}
            Registrar {ETIQUETA_TIPO[tipo].toLowerCase()}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
