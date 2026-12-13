"use client";

import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { etiquetaHora, HORAS_DESDE, HORAS_HASTA } from "@/lib/rango-minutal";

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
      <div className="grid gap-1.5">
        <Label htmlFor="startHour">Hora desde</Label>
        <Select
          name="startHour"
          value={String(startHour)}
          onValueChange={(value) => onChange("startHour", Number(value))}
          disabled={disabled}
        >
          <SelectTrigger id="startHour" className="w-28 bg-white">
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
      <div className="grid gap-1.5">
        <Label htmlFor="endHour">Hora hasta</Label>
        <Select
          name="endHour"
          value={String(endHour)}
          onValueChange={(value) => onChange("endHour", Number(value))}
          disabled={disabled}
        >
          <SelectTrigger id="endHour" className="w-28 bg-white">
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
