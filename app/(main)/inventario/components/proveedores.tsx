"use client";

import { Loader2, Plus } from "lucide-react";
import { type ReactNode, useState } from "react";
import { toast } from "sonner";
import { BotonInactivo } from "@/components/boton-inactivo";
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
import { faltante } from "@/lib/faltante";
import {
  type Proveedor,
  proveedoresDe,
  type Rubro,
} from "@/lib/inventario/proveedores/models";
import { enviar } from "./enviar-movimiento";

// Los proveedores de cilindros, de repuestos (data V30) y de mantenimiento de
// los equipos (data V32): una sola lista, y cada proveedor dice qué provee. Un
// proveedor no se borra: lo nombran los cilindros, los ingresos que se le
// compraron y los equipos que atendió.

/** El alta o la edición de un proveedor, en su diálogo. */
export function EditarProveedor({
  proveedor,
  rubro,
  disparador,
  onGuardado,
}: {
  /** Sin él, es un alta. */
  proveedor?: Proveedor;
  /** En un alta, lo que viene marcado. */
  rubro?: Rubro;
  disparador: ReactNode;
  onGuardado: (proveedor_id: number) => void;
}) {
  const [abierto, setAbierto] = useState(false);
  const [nombre, setNombre] = useState("");
  const [cilindros, setCilindros] = useState(false);
  const [repuestos, setRepuestos] = useState(false);
  const [mantenimiento, setMantenimiento] = useState(false);
  const [enviando, setEnviando] = useState(false);

  const abrir = (v: boolean) => {
    if (v) {
      setNombre(proveedor?.nombre ?? "");
      setCilindros(proveedor?.provee_cilindros ?? rubro === "cilindros");
      setRepuestos(proveedor?.provee_repuestos ?? rubro === "repuestos");
      setMantenimiento(
        proveedor?.provee_mantenimiento ?? rubro === "mantenimiento",
      );
    }
    setAbierto(v);
  };

  const falta = faltante([
    [
      nombre.trim().length >= 2,
      "Escribí el nombre del proveedor: al menos 2 letras.",
    ],
    [
      cilindros || repuestos || mantenimiento,
      "Marcá qué provee: cilindros, repuestos o mantenimiento.",
    ],
  ]);

  const guardar = async () => {
    setEnviando(true);
    try {
      const datos = {
        nombre,
        provee_cilindros: cilindros,
        provee_repuestos: repuestos,
        provee_mantenimiento: mantenimiento,
      };
      if (proveedor) {
        await enviar(
          `/api/inventario/proveedores/${proveedor.proveedor_id}`,
          datos,
          "PUT",
        );
        toast.success(`Proveedor ${nombre.trim()} guardado`);
        onGuardado(proveedor.proveedor_id);
      } else {
        const r = await enviar<{ proveedor_id: number }>(
          "/api/inventario/proveedores",
          datos,
        );
        toast.success(`Proveedor ${nombre.trim()} dado de alta`);
        onGuardado(r.proveedor_id);
      }
      setAbierto(false);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Error inesperado");
    } finally {
      setEnviando(false);
    }
  };

  return (
    <Dialog open={abierto} onOpenChange={abrir}>
      <DialogTrigger asChild>{disparador}</DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>
            {proveedor ? "Editar proveedor" : "Nuevo proveedor"}
          </DialogTitle>
          <DialogDescription>
            Quién nos vende cilindros de gas patrón o repuestos, o atiende el
            mantenimiento de los equipos. Puede ser más de una cosa.
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-4">
          <div className="grid gap-1.5">
            <Label htmlFor="proveedor-nombre">Nombre</Label>
            <Input
              id="proveedor-nombre"
              value={nombre}
              onChange={(e) => setNombre(e.target.value)}
            />
          </div>
          <fieldset className="grid gap-2">
            <legend className="mb-1 text-sm font-medium">Provee</legend>
            <div className="flex items-center gap-2">
              <Checkbox
                id="proveedor-cilindros"
                checked={cilindros}
                onCheckedChange={(v) => setCilindros(v === true)}
              />
              <Label htmlFor="proveedor-cilindros" className="font-normal">
                Cilindros de gas patrón
              </Label>
            </div>
            <div className="flex items-center gap-2">
              <Checkbox
                id="proveedor-repuestos"
                checked={repuestos}
                onCheckedChange={(v) => setRepuestos(v === true)}
              />
              <Label htmlFor="proveedor-repuestos" className="font-normal">
                Repuestos
              </Label>
            </div>
            <div className="flex items-center gap-2">
              <Checkbox
                id="proveedor-mantenimiento"
                checked={mantenimiento}
                onCheckedChange={(v) => setMantenimiento(v === true)}
              />
              <Label htmlFor="proveedor-mantenimiento" className="font-normal">
                Mantenimiento de los equipos
              </Label>
            </div>
          </fieldset>
        </div>
        <DialogFooter>
          <BotonInactivo
            onClick={guardar}
            disabled={enviando}
            motivoInactivo={falta}
          >
            {enviando && <Loader2 className="h-4 w-4 animate-spin" />}
            Guardar
          </BotonInactivo>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

const SIN_PROVEEDOR = "__sin_proveedor__";

/**
 * El proveedor de un alta o de un movimiento: los que proveen ese rubro,
 * «Sin dato» (salvo que sea obligatorio), y un botón para dar de alta uno
 * nuevo sin salir del formulario.
 */
export function CampoProveedor({
  id,
  proveedores,
  rubro,
  valor,
  onCambio,
  onNuevo,
  etiqueta = "Proveedor",
  obligatorio = false,
  sinDato = "Sin dato",
}: {
  id: string;
  proveedores: Proveedor[];
  rubro: Rubro;
  /** Null: sin dato (o, si es obligatorio, todavía sin elegir). */
  valor: number | null;
  onCambio: (v: number | null) => void;
  /** Después de un alta: recargar la lista (el campo ya queda elegido). */
  onNuevo: () => void;
  etiqueta?: string;
  /** Sin la opción «Sin dato»: hay que elegir uno. */
  obligatorio?: boolean;
  /** El texto de la opción sin proveedor. */
  sinDato?: string;
}) {
  const vacio = obligatorio ? "" : SIN_PROVEEDOR;
  return (
    <div className="grid gap-1.5">
      <Label htmlFor={id}>{etiqueta}</Label>
      <div className="flex gap-2">
        <Select
          value={valor === null ? vacio : String(valor)}
          onValueChange={(v) =>
            onCambio(v === SIN_PROVEEDOR || v === "" ? null : Number(v))
          }
        >
          <SelectTrigger id={id} className="min-w-0 flex-1">
            <SelectValue placeholder="Elegir el proveedor" />
          </SelectTrigger>
          <SelectContent>
            {!obligatorio && (
              <SelectItem value={SIN_PROVEEDOR}>{sinDato}</SelectItem>
            )}
            {proveedoresDe(proveedores, rubro).map((p) => (
              <SelectItem key={p.proveedor_id} value={String(p.proveedor_id)}>
                {p.nombre}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <EditarProveedor
          rubro={rubro}
          onGuardado={(nuevo) => {
            onCambio(nuevo);
            onNuevo();
          }}
          disparador={
            <Button
              type="button"
              variant="outline"
              size="icon"
              title="Nuevo proveedor"
              aria-label="Nuevo proveedor"
            >
              <Plus className="h-4 w-4" />
            </Button>
          }
        />
      </div>
    </div>
  );
}
