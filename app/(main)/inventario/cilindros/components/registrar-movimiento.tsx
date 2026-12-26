"use client";

import { ArrowRightLeft, Loader2 } from "lucide-react";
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
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { faltante, requisitoInstante, requisitoMotivo } from "@/lib/faltante";
import type {
  Cilindro,
  TipoMovimientoCilindro,
} from "@/lib/inventario/cilindros/models";
import {
  ETIQUETA_TIPO_CILINDRO,
  movimientosPosiblesCilindro,
  vigencia,
} from "@/lib/inventario/cilindros/presentacion";
import { type CatalogoInventario, MOTIVO_MIN } from "@/lib/inventario/models";
import {
  ahoraBuenosAires,
  buenosAiresAIso,
  sitiosActivos,
} from "@/lib/inventario/presentacion";
import {
  CampoInstante,
  CampoMotivo,
  CampoSitio,
} from "../../components/campos";
import { enviar } from "../../components/enviar-movimiento";

const AYUDA: Record<TipoMovimientoCilindro, string> = {
  conexion:
    "Queda conectado al analizador de su estación. Si había otro cilindro del mismo gas conectado, se desconecta en el mismo instante.",
  desconexion: "Sigue en la estación, sin conectar.",
  traslado:
    "Lo lleva a otro sitio. Si estaba conectado, se desconecta en el mismo movimiento.",
  baja: "Sale del inventario (vacío, devuelto al proveedor). Si estaba conectado, se desconecta. Si vuelve recargado, es un alta nueva.",
};

const TEXTO_OPCION: Record<TipoMovimientoCilindro, string> = {
  conexion: "Conectar",
  desconexion: "Desconectar",
  traslado: "Trasladar",
  baja: "Dar de baja",
};

/**
 * Conecta, desconecta, traslada o da de baja un cilindro. Ofrece solo lo que
 * el cilindro admite hoy (movimientosPosiblesCilindro); la base valida el
 * resto, también que el certificado valga el día de la conexión.
 */
export default function RegistrarMovimientoCilindro({
  cilindro,
  catalogo,
  onRegistrado,
  compacto = false,
  claseTexto,
}: {
  cilindro: Cilindro;
  catalogo: CatalogoInventario;
  onRegistrado: () => void;
  /** Con el texto corto, para la fila de la tabla o la tarjeta. */
  compacto?: boolean;
  /** Clases del texto del botón compacto: la tabla lo esconde si no entra. */
  claseTexto?: string;
}) {
  const tipos = movimientosPosiblesCilindro(cilindro);
  const [abierto, setAbierto] = useState(false);
  const [tipo, setTipo] = useState<TipoMovimientoCilindro>(
    tipos[0] ?? "traslado",
  );
  const [sitio, setSitio] = useState("");
  const [instante, setInstante] = useState("");
  const [motivo, setMotivo] = useState("");
  const [enviando, setEnviando] = useState(false);

  if (tipos.length === 0) return null;

  const abrir = (v: boolean) => {
    if (v) {
      setTipo(tipos[0]);
      setSitio("");
      setInstante(ahoraBuenosAires());
      setMotivo("");
    }
    setAbierto(v);
  };

  const iso = buenosAiresAIso(instante);
  const falta = faltante([
    [tipo !== "traslado" || sitio !== "", "Elegí a dónde va."],
    requisitoInstante(iso),
    requisitoMotivo(motivo, MOTIVO_MIN),
  ]);
  const donde = cilindro.sitio_nombre
    ? `Hoy en ${cilindro.sitio_nombre}${cilindro.en_uso ? ", conectado" : ""}.`
    : "";

  const registrar = async () => {
    setEnviando(true);
    try {
      await enviar("/api/inventario/cilindros/movimientos", {
        tipo,
        cilindro_id: cilindro.cilindro_id,
        ...(tipo === "traslado" ? { sitio } : {}),
        instante: iso,
        motivo,
      });
      toast.success(
        `Registrado: ${ETIQUETA_TIPO_CILINDRO[tipo]} del cilindro ${cilindro.numero_cilindro}`,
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
        {/* Un verbo y un sustantivo, como «Cambiar ubicación o estado» de
            los equipos; en la fila de la tabla, el verbo solo (`compacto`). */}
        {compacto ? (
          <Button
            variant="ghost"
            size="sm"
            className="h-7 gap-1.5 px-2"
            title="Registrar movimiento"
            aria-label={`Registrar movimiento del cilindro ${cilindro.numero_cilindro}`}
          >
            <ArrowRightLeft />
            <span className={claseTexto}>Registrar</span>
          </Button>
        ) : (
          <Button variant="ghost" size="sm">
            <ArrowRightLeft className="h-4 w-4" />
            Registrar movimiento
          </Button>
        )}
      </DialogTrigger>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>
            Cilindro {cilindro.numero_cilindro} · {cilindro.gas}
          </DialogTitle>
          <DialogDescription>
            {donde} {AYUDA[tipo]}
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="grid gap-1.5 sm:col-span-2">
            <Label htmlFor="cilindro-movimiento-tipo">Movimiento</Label>
            <Select
              value={tipo}
              onValueChange={(v) => setTipo(v as TipoMovimientoCilindro)}
            >
              <SelectTrigger id="cilindro-movimiento-tipo">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {tipos.map((t) => (
                  <SelectItem key={t} value={t}>
                    {TEXTO_OPCION[t]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          {tipo === "conexion" && vigencia(cilindro) === "vencido" && (
            <p className="rounded-md border border-red-700/30 bg-red-50 px-3 py-2 text-sm text-red-800 sm:col-span-2">
              Su certificado venció: no se puede conectar con fecha posterior al
              vencimiento.
            </p>
          )}
          {tipo === "traslado" && (
            <CampoSitio
              id="cilindro-movimiento-sitio"
              sitios={sitiosActivos(catalogo.sitios, cilindro.sitio_code)}
              valor={sitio}
              onCambio={setSitio}
            />
          )}
          <CampoInstante
            id="cilindro-movimiento-instante"
            valor={instante}
            onCambio={setInstante}
          />
          <p className="text-xs text-muted-foreground sm:col-span-2">
            Los movimientos de un cilindro van en orden: no se registra uno
            anterior a su último movimiento.
          </p>
          <CampoMotivo
            id="cilindro-movimiento-motivo"
            valor={motivo}
            onCambio={setMotivo}
            ayuda="Qué pasó y cómo se sabe (al menos 10 caracteres)"
          />
        </div>
        <DialogFooter>
          <BotonInactivo
            onClick={registrar}
            disabled={enviando}
            motivoInactivo={falta}
          >
            {enviando && <Loader2 className="h-4 w-4 animate-spin" />}
            {TEXTO_OPCION[tipo]}
          </BotonInactivo>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
