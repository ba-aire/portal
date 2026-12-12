"use client";

import { Building2, Loader2, Pencil, Plus } from "lucide-react";
import { type ReactNode, useState } from "react";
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
import {
  type Proveedor,
  proveedoresDe,
  type Rubro,
} from "@/lib/inventario/proveedores/models";
import { enviar } from "./enviar-movimiento";

// Los proveedores de cilindros y de repuestos (data V30): una sola lista, y
// cada proveedor dice qué provee. Un proveedor no se borra: lo nombran los
// cilindros y los ingresos que se le compraron.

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
  const [enviando, setEnviando] = useState(false);

  const abrir = (v: boolean) => {
    if (v) {
      setNombre(proveedor?.nombre ?? "");
      setCilindros(proveedor?.provee_cilindros ?? rubro === "cilindros");
      setRepuestos(proveedor?.provee_repuestos ?? rubro === "repuestos");
    }
    setAbierto(v);
  };

  const completo = nombre.trim().length >= 2 && (cilindros || repuestos);

  const guardar = async () => {
    setEnviando(true);
    try {
      const datos = {
        nombre,
        provee_cilindros: cilindros,
        provee_repuestos: repuestos,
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
            Quién nos vende cilindros de gas patrón, repuestos, o las dos cosas.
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
          </fieldset>
        </div>
        <DialogFooter>
          <Button onClick={guardar} disabled={enviando || !completo}>
            {enviando && <Loader2 className="h-4 w-4 animate-spin" />}
            Guardar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

const SIN_PROVEEDOR = "__sin_proveedor__";

/**
 * El proveedor de un alta: los que proveen ese rubro, «Sin dato», y un botón
 * para dar de alta uno nuevo sin salir del formulario.
 */
export function CampoProveedor({
  id,
  proveedores,
  rubro,
  valor,
  onCambio,
  onNuevo,
}: {
  id: string;
  proveedores: Proveedor[];
  rubro: Rubro;
  /** Null: sin dato. */
  valor: number | null;
  onCambio: (v: number | null) => void;
  /** Después de un alta: recargar la lista (el campo ya queda elegido). */
  onNuevo: () => void;
}) {
  return (
    <div className="grid gap-1.5">
      <Label htmlFor={id}>Proveedor</Label>
      <div className="flex gap-2">
        <Select
          value={valor === null ? SIN_PROVEEDOR : String(valor)}
          onValueChange={(v) =>
            onCambio(v === SIN_PROVEEDOR ? null : Number(v))
          }
        >
          <SelectTrigger id={id} className="min-w-0 flex-1">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={SIN_PROVEEDOR}>Sin dato</SelectItem>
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

const Marca = ({ si }: { si: boolean }) => (
  <span className={si ? "text-primary" : "text-muted-foreground"}>
    {si ? "Sí" : "No"}
  </span>
);

/** La lista de proveedores, con su alta y su edición. Solo para quien edita. */
export function Proveedores({
  proveedores,
  onCambio,
}: {
  proveedores: Proveedor[];
  onCambio: () => void;
}) {
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="ghost" size="sm">
          <Building2 className="h-4 w-4" />
          <span className="sr-only sm:not-sr-only">Proveedores</span>
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Proveedores</DialogTitle>
          <DialogDescription>
            Los de cilindros y los de repuestos, en una sola lista. Un proveedor
            no se borra: lo nombran los cilindros y los repuestos que se le
            compraron.
          </DialogDescription>
        </DialogHeader>
        {proveedores.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            Todavía no hay proveedores.
          </p>
        ) : (
          <div className="max-h-80 overflow-y-auto rounded-md border border-border">
            <table className="w-full text-sm">
              <thead className="sticky top-0 bg-white text-left text-muted-foreground">
                <tr className="border-b border-border">
                  <th className="px-3 py-2 font-medium">Nombre</th>
                  <th className="px-3 py-2 font-medium">Cilindros</th>
                  <th className="px-3 py-2 font-medium">Repuestos</th>
                  <th className="px-3 py-2">
                    <span className="sr-only">Editar</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {proveedores.map((p) => (
                  <tr
                    key={p.proveedor_id}
                    className="border-b border-border last:border-0"
                  >
                    <td className="px-3 py-1.5 font-medium text-primary">
                      {p.nombre}
                    </td>
                    <td className="px-3 py-1.5">
                      <Marca si={p.provee_cilindros} />
                    </td>
                    <td className="px-3 py-1.5">
                      <Marca si={p.provee_repuestos} />
                    </td>
                    <td className="px-3 py-1.5 text-right">
                      <EditarProveedor
                        proveedor={p}
                        onGuardado={onCambio}
                        disparador={
                          <Button
                            variant="ghost"
                            size="icon"
                            aria-label={`Editar ${p.nombre}`}
                            title="Editar"
                          >
                            <Pencil className="h-4 w-4" />
                          </Button>
                        }
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <DialogFooter>
          <EditarProveedor
            onGuardado={onCambio}
            disparador={
              <Button variant="outline">
                <Plus className="h-4 w-4" />
                Nuevo proveedor
              </Button>
            }
          />
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
