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
import {
  type CatalogoInventario,
  type Instrumento,
  MOTIVO_MIN,
} from "@/lib/inventario/models";
import {
  ahoraBuenosAires,
  buenosAiresAIso,
  dondeEsta,
  ETIQUETA_TIPO,
  movimientosPosibles,
  nombreAparato,
  sitiosActivos,
} from "@/lib/inventario/presentacion";
import { CampoInstante, CampoMotivo, CampoSitio, CamposLugar } from "./campos";
import { enviarMovimiento } from "./enviar-movimiento";

type Tipo = ReturnType<typeof movimientosPosibles>[number];

const AYUDA: Record<Tipo, string> = {
  instalacion:
    "Empieza a medir en esa cabina: los minutos desde ese instante se le atribuyen. Queda ubicado ahí.",
  mudanza:
    "Sale de su cabina y entra en la otra en el mismo instante. Para un traslado con días de taller en el medio, registrar un retiro y después una instalación.",
  retiro:
    "Deja de medir y va al sitio que elijas (depósito, laboratorio, service, o la misma cabina si queda ahí sin medir). Los minutos desde ese instante quedan sin atribuir hasta que se instale otro.",
  ubicacion:
    "Lo lleva de un sitio a otro sin medir: entre el depósito, el laboratorio y el service, o a una cabina sin puesto de medición.",
};

/** El texto del botón según lo que el equipo admite hoy. */
function textoBoton(tipos: Tipo[]) {
  if (tipos.includes("mudanza")) return "Mudar o retirar";
  if (tipos.includes("instalacion")) return "Instalar o trasladar";
  return "Trasladar";
}

/**
 * Cambia de lugar un equipo. Qué se puede hacer depende de dónde está: uno
 * que mide se muda o se retira (a un sitio); uno que no mide se instala (si su
 * clase mide) o se traslada. Uno dado de baja no tiene botón.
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
  const tipos = movimientosPosibles(instrumento);

  const [abierto, setAbierto] = useState(false);
  const [tipo, setTipo] = useState<Tipo>(tipos[0] ?? "ubicacion");
  const [estacion, setEstacion] = useState("");
  const [measurement, setMeasurement] = useState(instrumento.measurement ?? "");
  const [sitio, setSitio] = useState("");
  const [instante, setInstante] = useState("");
  const [motivo, setMotivo] = useState("");
  const [enviando, setEnviando] = useState(false);

  if (tipos.length === 0) return null;

  const abrir = (v: boolean) => {
    if (v) {
      setTipo(tipos[0]);
      setEstacion("");
      setMeasurement(instrumento.measurement ?? "");
      setSitio("");
      setInstante(ahoraBuenosAires());
      setMotivo("");
    }
    setAbierto(v);
  };

  const conPuesto = tipo === "instalacion" || tipo === "mudanza";
  // Solo los sitios activos (data V27). Trasladar al sitio donde ya está no es
  // un movimiento: no se ofrece.
  const sitios = sitiosActivos(
    catalogo.sitios,
    tipo === "ubicacion" ? instrumento.sitio_code : null,
  );
  const iso = buenosAiresAIso(instante);
  const completo =
    iso !== null &&
    motivo.trim().length >= MOTIVO_MIN &&
    (conPuesto ? estacion !== "" && measurement !== "" : sitio !== "");
  const donde = dondeEsta(instrumento, catalogo);

  const registrar = async () => {
    setEnviando(true);
    try {
      const id = await enviarMovimiento({
        tipo,
        instrument_id: instrumento.instrument_id,
        ...(conPuesto
          ? { destino: { station_code: estacion, measurement } }
          : { sitio }),
        instante: iso,
        motivo,
      });
      toast.success(`Registrado: ${ETIQUETA_TIPO[tipo]} (#${id})`);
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
          {textoBoton(tipos)}
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>{nombreAparato(instrumento)}</DialogTitle>
          <DialogDescription>
            {donde ? `Hoy en ${donde}.` : "Hoy no está ubicado."} {AYUDA[tipo]}
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-4 sm:grid-cols-2">
          {tipos.length > 1 && (
            <div className="grid gap-1.5 sm:col-span-2">
              <Label htmlFor="movimiento-tipo">Movimiento</Label>
              <Select value={tipo} onValueChange={(v) => setTipo(v as Tipo)}>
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
          {conPuesto ? (
            <CamposLugar
              catalogo={catalogo}
              estacion={estacion}
              measurement={measurement}
              onEstacion={setEstacion}
              onMeasurement={setMeasurement}
              prefijo="movimiento"
            />
          ) : (
            <CampoSitio
              id="movimiento-sitio"
              sitios={sitios}
              valor={sitio}
              onCambio={setSitio}
            />
          )}
          <CampoInstante
            id="movimiento-instante"
            valor={instante}
            onCambio={setInstante}
          />
          <p className="text-xs text-muted-foreground sm:col-span-2">
            Los movimientos de un equipo van en orden: no se registra uno
            anterior a su último movimiento. Si el instante es pasado y el
            equipo mide, los minutos desde entonces se recalculan solos.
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
