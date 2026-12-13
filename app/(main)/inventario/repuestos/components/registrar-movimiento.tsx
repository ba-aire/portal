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
  type CatalogoInventario,
  MOTIVO_MIN,
  type Sitio,
} from "@/lib/inventario/models";
import {
  ahoraBuenosAires,
  buenosAiresAIso,
  sitiosActivos,
} from "@/lib/inventario/presentacion";
import type { Proveedor } from "@/lib/inventario/proveedores/models";
import type {
  Repuesto,
  TipoMovimientoStock,
} from "@/lib/inventario/repuestos/models";
import {
  conUnidad,
  nombreDeSitio,
  origenesDeTraslado,
  stockEn,
} from "@/lib/inventario/repuestos/presentacion";
import {
  CampoInstante,
  CampoMotivo,
  CampoSitio,
} from "../../components/campos";
import { enviar } from "../../components/enviar-movimiento";
import { CampoProveedor } from "../../components/proveedores";

const TEXTO: Record<TipoMovimientoStock, string> = {
  ingreso: "Ingreso",
  traslado: "Traslado",
  ajuste: "Ajuste por conteo",
};

const AYUDA: Record<TipoMovimientoStock, string> = {
  ingreso:
    "Entra al inventario en un sitio: una compra, una donación, lo que llega del proveedor.",
  traslado: "Pasa de un sitio a otro. No puede salir más de lo que hay.",
  ajuste:
    "Se contó y no coincide con el libro: escribí lo que contaste y se registra la diferencia.",
};

/** Un número escrito con coma o punto, o null si está vacío o es inválido. */
function numero(s: string): number | null {
  if (s.trim() === "") return null;
  const n = Number(s.replace(",", "."));
  return Number.isFinite(n) ? n : null;
}

/** Los sitios activos y, además, los que tienen stock aunque estén inactivos. */
function sitiosDeAjuste(catalogo: CatalogoInventario, r: Repuesto): Sitio[] {
  const activos = sitiosActivos(catalogo.sitios);
  const extra = catalogo.sitios.filter(
    (s) => !s.activo && r.stock.some((x) => x.sitio_code === s.sitio_code),
  );
  return [...activos, ...extra];
}

/**
 * Un ingreso, un traslado o un ajuste de un repuesto. Los consumos no: se
 * registran desde el mantenimiento. La base verifica que el stock no quede
 * negativo en ningún momento, también con instantes pasados.
 */
export default function RegistrarMovimientoRepuesto({
  repuesto,
  catalogo,
  proveedores,
  onProveedores,
  onRegistrado,
  compacto = false,
  claseTexto,
}: {
  repuesto: Repuesto;
  catalogo: CatalogoInventario;
  proveedores: Proveedor[];
  onProveedores: () => void;
  onRegistrado: () => void;
  /** Con el texto corto, para la fila de la tabla o la tarjeta. */
  compacto?: boolean;
  /** Clases del texto del botón compacto: la tabla lo esconde si no entra. */
  claseTexto?: string;
}) {
  const origenes = origenesDeTraslado(repuesto);
  const tipos: TipoMovimientoStock[] =
    origenes.length > 0
      ? ["ingreso", "traslado", "ajuste"]
      : ["ingreso", "ajuste"];

  const [abierto, setAbierto] = useState(false);
  const [tipo, setTipo] = useState<TipoMovimientoStock>("ingreso");
  const [sitio, setSitio] = useState("");
  const [origen, setOrigen] = useState("");
  const [destino, setDestino] = useState("");
  const [cantidad, setCantidad] = useState("");
  const [proveedor, setProveedor] = useState<number | null>(null);
  const [instante, setInstante] = useState("");
  const [motivo, setMotivo] = useState("");
  const [enviando, setEnviando] = useState(false);

  const abrir = (v: boolean) => {
    if (v) {
      setTipo("ingreso");
      setSitio("");
      setOrigen(origenes.length === 1 ? origenes[0].sitio_code : "");
      setDestino("");
      setCantidad("");
      setProveedor(null);
      setInstante(ahoraBuenosAires());
      setMotivo("");
    }
    setAbierto(v);
  };

  const n = numero(cantidad);
  const iso = buenosAiresAIso(instante);
  const hayEnOrigen = origen ? stockEn(repuesto, origen) : 0;
  const falta = faltante([
    [tipo !== "traslado" || origen !== "", "Elegí de dónde sale."],
    [tipo !== "traslado" || destino !== "", "Elegí a dónde va."],
    [tipo === "traslado" || sitio !== "", "Elegí el sitio."],
    [n !== null, "Escribí la cantidad."],
    [
      n === null || (tipo === "ajuste" ? n >= 0 : n > 0),
      tipo === "ajuste"
        ? "La cantidad contada no puede ser negativa."
        : "La cantidad tiene que ser mayor que cero.",
    ],
    [
      tipo !== "traslado" || n === null || n <= hayEnOrigen,
      `En el origen hay ${hayEnOrigen}: no se puede trasladar más.`,
    ],
    requisitoInstante(iso),
    requisitoMotivo(motivo, MOTIVO_MIN),
  ]);
  const u = repuesto.unidad;

  const registrar = async () => {
    setEnviando(true);
    try {
      const comun = {
        tipo,
        repuesto_id: repuesto.repuesto_id,
        instante: iso,
        motivo,
      };
      const pedido =
        tipo === "ingreso"
          ? { ...comun, sitio, cantidad: n, proveedor_id: proveedor }
          : tipo === "traslado"
            ? { ...comun, origen, destino, cantidad: n }
            : { ...comun, sitio, contado: n };
      await enviar("/api/inventario/repuestos/movimientos", pedido);
      toast.success(
        `Registrado: ${TEXTO[tipo].toLowerCase()} de ${repuesto.marca} ${repuesto.numero_parte}`,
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
            aria-label={`Registrar movimiento del repuesto ${repuesto.marca} ${repuesto.numero_parte}`}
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
            {repuesto.marca} {repuesto.numero_parte}
          </DialogTitle>
          <DialogDescription>
            {repuesto.descripcion}. Hay {conUnidad(repuesto.cantidad_total, u)}{" "}
            en total. {AYUDA[tipo]}
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="grid gap-1.5 sm:col-span-2">
            <Label htmlFor="stock-tipo">Movimiento</Label>
            <Select
              value={tipo}
              onValueChange={(v) => setTipo(v as TipoMovimientoStock)}
            >
              <SelectTrigger id="stock-tipo">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {tipos.map((t) => (
                  <SelectItem key={t} value={t}>
                    {TEXTO[t]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {tipo === "traslado" ? (
            <>
              <div className="grid gap-1.5">
                <Label htmlFor="stock-origen">De dónde sale</Label>
                <Select value={origen} onValueChange={setOrigen}>
                  <SelectTrigger id="stock-origen">
                    <SelectValue placeholder="Elegir" />
                  </SelectTrigger>
                  <SelectContent>
                    {origenes.map((s) => (
                      <SelectItem key={s.sitio_code} value={s.sitio_code}>
                        {nombreDeSitio(s)} ({conUnidad(s.cantidad, u)})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <CampoSitio
                id="stock-destino"
                sitios={sitiosActivos(catalogo.sitios, origen)}
                valor={destino}
                onCambio={setDestino}
              />
            </>
          ) : (
            <CampoSitio
              id="stock-sitio"
              sitios={
                tipo === "ajuste"
                  ? sitiosDeAjuste(catalogo, repuesto)
                  : sitiosActivos(catalogo.sitios)
              }
              valor={sitio}
              onCambio={setSitio}
              etiqueta={tipo === "ingreso" ? "A dónde entra" : "Dónde se contó"}
            />
          )}

          <div className="grid gap-1.5">
            <Label htmlFor="stock-cantidad">
              {tipo === "ajuste" ? "Cuánto hay" : "Cantidad"} ({u})
            </Label>
            <Input
              id="stock-cantidad"
              inputMode="decimal"
              value={cantidad}
              onChange={(e) => setCantidad(e.target.value)}
              aria-describedby="stock-cantidad-ayuda"
            />
            <p
              id="stock-cantidad-ayuda"
              className="text-xs text-muted-foreground"
            >
              {tipo === "traslado" && origen
                ? `En el origen hay ${conUnidad(hayEnOrigen, u)}.`
                : tipo === "ajuste" && sitio
                  ? `Según el libro, hoy hay ${conUnidad(stockEn(repuesto, sitio), u)}.`
                  : " "}
            </p>
          </div>

          {tipo === "ingreso" && (
            <CampoProveedor
              id="stock-proveedor"
              proveedores={proveedores}
              rubro="repuestos"
              valor={proveedor}
              onCambio={setProveedor}
              onNuevo={onProveedores}
            />
          )}

          <CampoInstante
            id="stock-instante"
            valor={instante}
            onCambio={setInstante}
          />
          <CampoMotivo
            id="stock-motivo"
            valor={motivo}
            onCambio={setMotivo}
            ayuda={
              tipo === "ingreso"
                ? "Compra, remito o de dónde viene (al menos 10 caracteres)"
                : "Qué pasó y cómo se sabe (al menos 10 caracteres)"
            }
          />
        </div>
        <DialogFooter>
          <BotonInactivo
            onClick={registrar}
            disabled={enviando}
            motivoInactivo={falta}
          >
            {enviando && <Loader2 className="h-4 w-4 animate-spin" />}
            Registrar {TEXTO[tipo].toLowerCase()}
          </BotonInactivo>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
