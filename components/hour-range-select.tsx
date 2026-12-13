"use client";

import { CAMPO, CONTROL, ETIQUETA } from "@/components/campos-consulta";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { etiquetaHora, HORAS_DESDE, HORAS_HASTA } from "@/lib/rango-minutal";
import { cn } from "@/lib/utils";

interface HourRangeSelectProps {
  startHour: number;
  endHour: number;
  disabled?: boolean;
  onChange: (key: "startHour" | "endHour", value: number) => void;
}

/** Franja horaria de un día: lo que acompaña al selector de día en los minutales. */
export default function HourRangeSelect({
  startHour,
  endHour,
  disabled,
  onChange,
}: HourRangeSelectProps) {
  return (
    <>
      <div className={CAMPO}>
        <Label className={ETIQUETA} htmlFor="startHour">
          Hora desde
        </Label>
        <Select
          name="startHour"
          value={String(startHour)}
          onValueChange={(value) => onChange("startHour", Number(value))}
          disabled={disabled}
        >
          <SelectTrigger id="startHour" className={cn("w-28", CONTROL)}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {HORAS_DESDE.map((hora) => (
              <SelectItem key={hora} value={String(hora)}>
                {etiquetaHora(hora)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className={CAMPO}>
        <Label className={ETIQUETA} htmlFor="endHour">
          Hora hasta
        </Label>
        <Select
          name="endHour"
          value={String(endHour)}
          onValueChange={(value) => onChange("endHour", Number(value))}
          disabled={disabled}
        >
          <SelectTrigger id="endHour" className={cn("w-28", CONTROL)}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {HORAS_HASTA.map((hora) => (
              <SelectItem key={hora} value={String(hora)}>
                {etiquetaHora(hora)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
    </>
  );
}
