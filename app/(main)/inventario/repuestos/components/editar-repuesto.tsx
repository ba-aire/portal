"use client";

import { Loader2, Pencil, Plus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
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
import { faltante } from "@/lib/faltante";
import type { CatalogoInventario } from "@/lib/inventario/models";
import type { Repuesto } from "@/lib/inventario/repuestos/models";
import { enviar } from "../../components/enviar-movimiento";

// Las unidades más comunes, para sugerir; se puede escribir otra.
const UNIDADES = ["unidad", "rollo", "caja", "juego", "metro", "litro"];

/**
 * El alta de un repuesto en el catálogo, o la corrección de sus datos. El
 * stock no se toca acá: entra con un ingreso. Un alta abre la ficha del
 * repuesto nuevo.
 */
export default function EditarRepuesto({
  catalogo,
  repuesto,
  marcas,
  onGuardado,
}: {
  catalogo: CatalogoInventario;
  /** Sin él, es un alta. */
  repuesto?: Repuesto;
  /** Las marcas que ya están en el catálogo, para sugerir. */
  marcas: string[];
  onGuardado?: () => void;
}) {
  const router = useRouter();
  const [abierto, setAbierto] = useState(false);
  const [marca, setMarca] = useState("");
  const [parte, setParte] = useState("");
  const [descripcion, setDescripcion] = useState("");
  const [unidad, setUnidad] = useState("");
  const [modelos, setModelos] = useState<Set<number>>(new Set());
  const [buscar, setBuscar] = useState("");
  const [enviando, setEnviando] = useState(false);

  const abrir = (v: boolean) => {
    if (v) {
      setMarca(repuesto?.marca ?? "");
      setParte(repuesto?.numero_parte ?? "");
      setDescripcion(repuesto?.descripcion ?? "");
      setUnidad(repuesto?.unidad ?? "unidad");
      setModelos(new Set(repuesto?.model_ids ?? []));
      setBuscar("");
    }
    setAbierto(v);
  };

  const visibles = useMemo(() => {
    const t = buscar.trim().toLowerCase();
    return catalogo.modelos.filter(
      (m) => t === "" || `${m.marca} ${m.modelo}`.toLowerCase().includes(t),
    );
  }, [catalogo.modelos, buscar]);

  const alternar = (id: number, si: boolean) =>
    setModelos((prev) => {
      const nuevo = new Set(prev);
      if (si) nuevo.add(id);
      else nuevo.delete(id);
      return nuevo;
    });

  const falta = faltante([
    [marca.trim() !== "", "Escribí la marca."],
    [parte.trim() !== "", "Escribí el número de parte."],
    [
      descripcion.trim().length >= 3,
      "Escribí la descripción: al menos 3 caracteres.",
    ],
    [unidad.trim() !== "", "Escribí la unidad en que se cuenta."],
  ]);

  const guardar = async () => {
    setEnviando(true);
    const datos = {
      marca,
      numero_parte: parte,
      descripcion,
      unidad,
      model_ids: [...modelos],
    };
    try {
      if (repuesto) {
        await enviar(
          `/api/inventario/repuestos/${repuesto.repuesto_id}`,
          datos,
          "PUT",
        );
        toast.success("Datos del repuesto guardados");
        setAbierto(false);
        onGuardado?.();
      } else {
        const r = await enviar<{ repuesto_id: number }>(
          "/api/inventario/repuestos",
          datos,
        );
        toast.success(
          "Repuesto agregado al catálogo. Su stock entra con un ingreso.",
        );
        setAbierto(false);
        router.push(`/inventario/repuestos/${r.repuesto_id}`);
      }
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Error inesperado");
    } finally {
      setEnviando(false);
    }
  };

  return (
    <Dialog open={abierto} onOpenChange={abrir}>
      <DialogTrigger asChild>
        {repuesto ? (
          <Button variant="ghost" size="sm">
            <Pencil className="h-4 w-4" />
            Editar
          </Button>
        ) : (
          <Button variant="outline">
            <Plus className="h-4 w-4" />
            Dar de alta
          </Button>
        )}
      </DialogTrigger>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>
            {repuesto ? "Datos del repuesto" : "Alta de un repuesto"}
          </DialogTitle>
          <DialogDescription>
            {repuesto
              ? "Corrige los datos del catálogo. El stock no cambia: cambia con los movimientos."
              : "Un repuesto nuevo en el catálogo, sin stock: lo que hay entra después con un ingreso, desde su ficha."}{" "}
            La marca es la del fabricante del repuesto, no la del equipo donde
            va.
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="grid gap-1.5">
            <Label htmlFor="repuesto-marca">Marca</Label>
            <Input
              id="repuesto-marca"
              list="repuesto-marcas"
              value={marca}
              onChange={(e) => setMarca(e.target.value)}
            />
            <datalist id="repuesto-marcas">
              {marcas.map((m) => (
                <option key={m} value={m} />
              ))}
            </datalist>
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="repuesto-parte">Número de parte</Label>
            <Input
              id="repuesto-parte"
              value={parte}
              onChange={(e) => setParte(e.target.value)}
              placeholder="El del fabricante"
            />
          </div>
          <div className="grid gap-1.5 sm:col-span-2">
            <Label htmlFor="repuesto-descripcion">Descripción</Label>
            <Input
              id="repuesto-descripcion"
              value={descripcion}
              onChange={(e) => setDescripcion(e.target.value)}
              placeholder="Bomba de muestreo, cinta de filtro del BAM..."
            />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="repuesto-unidad">Se cuenta por</Label>
            <Input
              id="repuesto-unidad"
              list="repuesto-unidades"
              value={unidad}
              onChange={(e) => setUnidad(e.target.value)}
            />
            <datalist id="repuesto-unidades">
              {UNIDADES.map((u) => (
                <option key={u} value={u} />
              ))}
            </datalist>
          </div>
          <fieldset className="grid gap-1.5 sm:col-span-2">
            <legend className="mb-1.5 text-sm font-medium">
              Sirve para{" "}
              <span className="font-normal text-muted-foreground">
                {modelos.size === 0
                  ? "(ninguno marcado: genérico)"
                  : `(${modelos.size} ${modelos.size === 1 ? "modelo" : "modelos"})`}
              </span>
            </legend>
            <Input
              type="search"
              aria-label="Buscar un modelo"
              placeholder="Buscar un modelo"
              value={buscar}
              onChange={(e) => setBuscar(e.target.value)}
            />
            <div className="grid max-h-48 gap-1 overflow-y-auto rounded-md border border-input p-2 sm:grid-cols-2">
              {visibles.map((m) => (
                <div key={m.model_id} className="flex items-center gap-2">
                  <Checkbox
                    id={`repuesto-modelo-${m.model_id}`}
                    checked={modelos.has(m.model_id)}
                    onCheckedChange={(v) => alternar(m.model_id, v === true)}
                  />
                  <Label
                    htmlFor={`repuesto-modelo-${m.model_id}`}
                    className="font-normal"
                  >
                    {m.marca} {m.modelo}
                  </Label>
                </div>
              ))}
              {visibles.length === 0 && (
                <p className="text-sm text-muted-foreground">
                  Ningún modelo con ese texto.
                </p>
              )}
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
            {repuesto ? "Guardar" : "Dar de alta"}
          </BotonInactivo>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
