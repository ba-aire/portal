"use client";

import type { ReactNode } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { DatosFormulario } from "@/lib/inventario/cilindros/formulario";
import { UNIDADES_CILINDRO } from "@/lib/inventario/cilindros/models";
import type { Proveedor } from "@/lib/inventario/proveedores/models";
import { CampoProveedor } from "../../components/proveedores";

/**
 * Los datos de un cilindro, del certificado y del cilindro mismo (data V33):
 * los mismos campos en el alta y en la edición. El gas lo pone quien los usa
 * (`campoGas`, después del número): se elige en el alta y no se edita.
 */
export function CamposDatosCilindro({
  prefijo,
  datos,
  onCambio,
  gas,
  campoGas,
  fechasMal,
  presionesMal,
  proveedores,
  onProveedores,
  fabricantes,
  opcionales = { incertidumbre: false, valvula: false },
}: {
  /** Para los id de los campos: dos formularios pueden estar en la página. */
  prefijo: string;
  datos: DatosFormulario;
  onCambio: (d: DatosFormulario) => void;
  /** El gas elegido: el NOx solo se pide en uno de NO. */
  gas: string;
  campoGas?: ReactNode;
  fechasMal: boolean;
  presionesMal: boolean;
  proveedores: Proveedor[];
  onProveedores: () => void;
  /** Los fabricantes ya escritos, para sugerirlos. */
  fabricantes: string[];
  /** En la edición de un cilindro de antes de V33 que no los tenía. */
  opcionales?: { incertidumbre: boolean; valvula: boolean };
}) {
  const id = (campo: string) => `${prefijo}-${campo}`;
  const cambiar =
    (campo: keyof DatosFormulario) =>
    (v: string): void =>
      onCambio({ ...datos, [campo]: v });

  return (
    <>
      <div className="grid gap-1.5">
        <Label htmlFor={id("numero")}>Número de cilindro</Label>
        <Input
          id={id("numero")}
          value={datos.numeroCilindro}
          onChange={(e) => cambiar("numeroCilindro")(e.target.value)}
          placeholder="El grabado en el cilindro"
        />
      </div>
      {campoGas}
      <div className="grid gap-1.5">
        <Label htmlFor={id("concentracion")}>Concentración certificada</Label>
        <div className="flex gap-2">
          <Input
            id={id("concentracion")}
            inputMode="decimal"
            value={datos.concentracion}
            onChange={(e) => cambiar("concentracion")(e.target.value)}
            className="min-w-0 flex-1"
          />
          <Select value={datos.unidad} onValueChange={cambiar("unidad")}>
            <SelectTrigger className="w-24" aria-label="Unidad">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {UNIDADES_CILINDRO.map((u) => (
                <SelectItem key={u} value={u}>
                  {u}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>
      <CampoNumero
        id={id("incertidumbre")}
        etiqueta={
          opcionales.incertidumbre
            ? "Incertidumbre (opcional)"
            : "Incertidumbre"
        }
        unidad="%"
        valor={datos.incertidumbre}
        onCambio={cambiar("incertidumbre")}
        ayuda="La del certificado: el «± 1 %» de la concentración."
      />
      {gas === "no" && (
        <>
          <CampoNumero
            id={id("nox")}
            etiqueta="NOx (opcional)"
            unidad={datos.unidad}
            valor={datos.nox}
            onCambio={cambiar("nox")}
            ayuda="El NOx total del certificado."
          />
          <CampoNumero
            id={id("nox-incertidumbre")}
            etiqueta="Incertidumbre del NOx (opcional)"
            unidad="%"
            valor={datos.noxIncertidumbre}
            onCambio={cambiar("noxIncertidumbre")}
            ayuda="Sin ella, el NOx queda de referencia."
          />
        </>
      )}
      <div className="grid gap-1.5">
        <Label htmlFor={id("certificado")}>Número de certificado</Label>
        <Input
          id={id("certificado")}
          value={datos.certificado}
          onChange={(e) => cambiar("certificado")(e.target.value)}
        />
      </div>
      <div className="grid gap-1.5">
        <Label htmlFor={id("certificado-el")}>Certificado el</Label>
        <Input
          id={id("certificado-el")}
          type="date"
          value={datos.certificadoEl}
          onChange={(e) => cambiar("certificadoEl")(e.target.value)}
        />
      </div>
      <div className="grid gap-1.5">
        <Label htmlFor={id("vence-el")}>Vence el</Label>
        <Input
          id={id("vence-el")}
          type="date"
          value={datos.venceEl}
          onChange={(e) => cambiar("venceEl")(e.target.value)}
          aria-invalid={fechasMal || undefined}
          aria-describedby={fechasMal ? id("fechas-mal") : undefined}
        />
        {fechasMal && (
          <p id={id("fechas-mal")} className="text-xs text-red-700">
            Tiene que ser posterior a la certificación.
          </p>
        )}
      </div>
      <CampoProveedor
        id={id("proveedor")}
        proveedores={proveedores}
        rubro="cilindros"
        valor={datos.proveedor}
        onCambio={(p) => onCambio({ ...datos, proveedor: p })}
        onNuevo={onProveedores}
      />
      <div className="grid gap-1.5">
        <Label htmlFor={id("fabricante")}>Fabricante (opcional)</Label>
        <Input
          id={id("fabricante")}
          value={datos.fabricante}
          onChange={(e) => cambiar("fabricante")(e.target.value)}
          list={id("fabricantes")}
          autoComplete="off"
          aria-describedby={id("fabricante-ayuda")}
        />
        <datalist id={id("fabricantes")}>
          {fabricantes.map((f) => (
            <option key={f} value={f} />
          ))}
        </datalist>
        <p
          id={id("fabricante-ayuda")}
          className="text-xs text-muted-foreground"
        >
          Quien prepara y certifica la mezcla, si no es el proveedor.
        </p>
      </div>
      <div className="grid gap-1.5">
        <Label htmlFor={id("valvula")}>
          {opcionales.valvula ? "Válvula (CGA, opcional)" : "Válvula (CGA)"}
        </Label>
        <Input
          id={id("valvula")}
          inputMode="numeric"
          maxLength={3}
          value={datos.valvula}
          onChange={(e) => cambiar("valvula")(e.target.value)}
          placeholder="350, 660"
          aria-describedby={id("valvula-ayuda")}
        />
        <p id={id("valvula-ayuda")} className="text-xs text-muted-foreground">
          El número de la conexión, en el certificado.
        </p>
      </div>
      <div className="grid gap-1.5">
        <Label htmlFor={id("numero-parte")}>Número de parte (opcional)</Label>
        <Input
          id={id("numero-parte")}
          value={datos.numeroParte}
          onChange={(e) => cambiar("numeroParte")(e.target.value)}
          className="font-mono"
        />
      </div>
      <CampoNumero
        id={id("presion-llenado")}
        etiqueta="Presión de llenado (opcional)"
        unidad="psig"
        valor={datos.presionLlenado}
        onCambio={cambiar("presionLlenado")}
      />
      <CampoNumero
        id={id("presion-minima")}
        etiqueta="Presión mínima de uso (opcional)"
        unidad="psig"
        valor={datos.presionMinima}
        onCambio={cambiar("presionMinima")}
        error={
          presionesMal ? "Tiene que ser menor que la de llenado." : undefined
        }
      />
      <CampoNumero
        id={id("volumen")}
        etiqueta="Volumen (opcional)"
        unidad="ft³"
        valor={datos.volumen}
        onCambio={cambiar("volumen")}
      />
    </>
  );
}

/** Un número con su unidad al lado, su ayuda y su error debajo. */
function CampoNumero({
  id,
  etiqueta,
  unidad,
  valor,
  onCambio,
  ayuda,
  error,
}: {
  id: string;
  etiqueta: string;
  unidad: string;
  valor: string;
  onCambio: (v: string) => void;
  ayuda?: string;
  error?: string;
}) {
  const nota = error ?? ayuda;
  return (
    <div className="grid content-start gap-1.5">
      <Label htmlFor={id}>{etiqueta}</Label>
      <div className="flex items-center gap-2">
        <Input
          id={id}
          inputMode="decimal"
          value={valor}
          onChange={(e) => onCambio(e.target.value)}
          className="min-w-0 flex-1"
          aria-invalid={error ? true : undefined}
          aria-describedby={nota ? `${id}-nota` : undefined}
        />
        <span className="w-10 shrink-0 text-sm text-muted-foreground">
          {unidad}
        </span>
      </div>
      {nota && (
        <p
          id={`${id}-nota`}
          className={
            error ? "text-xs text-red-700" : "text-xs text-muted-foreground"
          }
        >
          {nota}
        </p>
      )}
    </div>
  );
}
