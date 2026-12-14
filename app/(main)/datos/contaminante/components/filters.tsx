"use client";

import { ChevronDownIcon, Loader2, Search } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { z } from "zod";
import {
  BOTON,
  CAMPO,
  CONTROL,
  ETIQUETA,
  FILA_CAMPOS,
} from "@/components/campos-consulta";
import { ConSubindices } from "@/components/con-subindices";
import HourRangeSelect from "@/components/hour-range-select";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectSeparator,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  filtrosAUrl,
  filtrosDesdeUrl,
  filtrosParaBuscar,
} from "@/lib/datos/filtros-url";
import { filtrosSchema } from "@/lib/datos/models";
import { OPCIONES_ESTACION } from "@/lib/estaciones";
import { HORA_DESDE_DEFECTO, HORA_HASTA_DEFECTO } from "@/lib/rango-minutal";
import { cn } from "@/lib/utils";

export interface FiltrosType {
  metrica: string;
  interval: string;
  startDate: Date | undefined;
  endDate: Date | undefined;
  locations: string;
  // Solo minutales: franja del día elegido (desde 0-23, hasta 1-24 exclusivo).
  startHour?: number;
  endHour?: number;
}

export const contaminantesOptions = [
  { label: "CO", value: "co" },
  { label: "NO₂ solo", value: "no2" },
  { label: "NOₓ totales", value: "nox" },
  { label: "PM₁₀", value: "pm10" },
  { label: "PM₂.₅", value: "pm25" },
  { label: "PM₁₀ y PM₂.₅", value: "pm1025" },
  { label: "O₃", value: "o3" },
  { label: "SO₂", value: "so2" },
];

export const promedioOptions = [
  { label: "Minutos", value: "minute" },
  { label: "Horas", value: "hour" },
  { label: "Media móvil 8 h", value: "mov8h" },
  { label: "Media móvil 24 h", value: "mov24h" },
];

/**
 * El valor del botón de estaciones: el nombre si es una, la cantidad si son
 * más (el patrón de Primer para selecciones múltiples).
 */
function textoEstaciones(codigos: string[]): string {
  if (codigos.length === 0) return "Elegir estaciones";
  if (codigos.length === 1) {
    return (
      OPCIONES_ESTACION.find((o) => o.value === codigos[0])?.label ?? codigos[0]
    );
  }
  return `${codigos.length} estaciones`;
}

interface FiltrosProps {
  currentFilters: FiltrosType;
  isLoading?: boolean;
  onFetch?: (filters: FiltrosType) => void;
}

export default function Filtros({
  currentFilters,
  isLoading = false,
  onFetch,
}: FiltrosProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  // Al abrir la página, los filtros salen de la URL (lo que escribe "Buscar
  // datos"), así una búsqueda compartida o recargada se reproduce. Lo inválido
  // se ignora y queda el valor por defecto.
  const [desdeUrl] = useState(() =>
    filtrosDesdeUrl(searchParams, currentFilters),
  );
  const [localFilters, setLocalFilters] = useState(desdeUrl.filtros);

  // Con el juego completo y válido en la URL, se busca sin esperar el clic.
  // El ref evita la segunda búsqueda del doble efecto de StrictMode.
  const buscoDesdeUrl = useRef(false);
  useEffect(() => {
    if (buscoDesdeUrl.current || !desdeUrl.busqueda) return;
    buscoDesdeUrl.current = true;
    onFetch?.(desdeUrl.busqueda);
  }, [desdeUrl, onFetch]);
  // (no local inline errors; usamos toasts para notificar)
  // Estado para popup de date pickers
  const [openStartDate, setOpenStartDate] = useState(false);
  const [openEndDate, setOpenEndDate] = useState(false);
  const [openLocations, setOpenLocations] = useState(false);

  // Helper que formatea la fecha para la UI: 'lun, dd/mm/yyyy'
  const formatDateUI = (date: string | Date | undefined) => {
    if (!date) return "Elegir fecha";
    const d = typeof date === "string" ? new Date(date) : date;
    if (Number.isNaN(d.getTime())) return "Elegir fecha";
    return d.toLocaleDateString("es-AR", {
      weekday: "short",
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
    });
  };

  const esMinutal = localFilters.interval === "minute";

  // Setter genérico de cambios locales y limpieza de errores del campo
  const handleChange = (key: string, value: unknown) => {
    setLocalFilters((prev) => ({ ...prev, [key]: value }));
  };

  // Helpers para manejar selección múltiple de estaciones
  const selectedLocations = (localFilters.locations || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

  const toggleLocation = (loc: string, checked: boolean) => {
    const set = new Set(selectedLocations);
    if (checked) {
      set.add(loc);
    } else {
      set.delete(loc);
    }
    const joined = Array.from(set).join(",");
    handleChange("locations", joined);
  };

  // Valida usando Zod y devuelve un objeto con errores por campo (no muta estado)
  const validateFilters = (): Record<string, string> => {
    try {
      // En minutales el día es uno solo: no hay "hasta" para elegir.
      filtrosSchema.parse({
        ...localFilters,
        endDate: esMinutal ? localFilters.startDate : localFilters.endDate,
      } as unknown);
      return {};
    } catch (err) {
      if (err instanceof z.ZodError) {
        const nextErrors: Record<string, string> = {};
        for (const issue of err.issues) {
          const key = issue.path[0] as string | undefined;
          if (key && !nextErrors[key]) {
            nextErrors[key] = issue.message;
          }
        }
        return nextErrors;
      }
      throw err;
    }
  };

  const handleApply = () => {
    // Validación cliente
    const nextErrors = validateFilters();
    if (Object.keys(nextErrors).length > 0) {
      // Mostrar toasts de error (máx. 3)
      Object.values(nextErrors)
        .slice(0, 3)
        .forEach((m) => {
          toast.error(m);
        });
      return;
    }

    const filtersToSend = filtrosParaBuscar(localFilters);
    if (onFetch) onFetch(filtersToSend);
    router.replace(`${pathname}?${filtrosAUrl(filtersToSend).toString()}`);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Explorador de datos"
        description="Seleccioná el contaminante, el tipo de integración y el rango de fechas para consultar los datos. Los datos minutales se consultan de a un día, con la franja horaria que elijas."
      />
      {/* Dos grupos, qué y cuándo, que bajan enteros cuando no entran en una
          fila: el botón queda siempre al lado de las fechas (BAIRE-151). */}
      <div className={FILA_CAMPOS}>
        <div className={FILA_CAMPOS}>
          {/* Select contaminante (metrica) */}
          <div className={CAMPO}>
            <Label className={ETIQUETA} htmlFor="metrica">
              Contaminante
            </Label>
            <Select
              name="metrica"
              value={localFilters.metrica}
              onValueChange={(value) => handleChange("metrica", value)}
              disabled={isLoading}
            >
              <SelectTrigger id="metrica" className={cn("w-36", CONTROL)}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {contaminantesOptions.map((opt) => (
                  <SelectItem key={opt.value} value={opt.value}>
                    <ConSubindices texto={opt.label} />
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Select promedio (minutal, horario, diario) */}
          <div className={CAMPO}>
            <Label className={ETIQUETA} htmlFor="interval">
              Integración
            </Label>
            <Select
              name="interval"
              value={localFilters.interval ?? ""}
              onValueChange={(value) => handleChange("interval", value)}
              disabled={isLoading}
            >
              <SelectTrigger id="interval" className={cn("w-40", CONTROL)}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {promedioOptions.map((opt) => (
                  <SelectItem key={opt.value} value={opt.value}>
                    {opt.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Select locations con selección múltiple (checkboxes) */}
          {/* Si metrica es NOx, permite seleccionar solo 1 estación */}
          <div className={CAMPO}>
            <Label className={ETIQUETA} htmlFor="locations">
              Estaciones
            </Label>
            <Popover open={openLocations} onOpenChange={setOpenLocations}>
              <PopoverTrigger asChild>
                <Button
                  variant="outline"
                  id="locations"
                  className={cn("w-44 justify-between font-normal", CONTROL)}
                  disabled={isLoading}
                >
                  {textoEstaciones(selectedLocations)}
                  <ChevronDownIcon />
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-60 p-2" align="start">
                <div className="flex flex-col gap-2 max-h-64 overflow-auto">
                  {OPCIONES_ESTACION.map((opt) => {
                    const checked = selectedLocations.includes(opt.value);
                    return (
                      <label
                        key={opt.value}
                        htmlFor={`loc-${opt.value}`}
                        className="flex items-center gap-2 cursor-pointer"
                      >
                        <Checkbox
                          checked={checked}
                          onCheckedChange={(val) =>
                            toggleLocation(opt.value, Boolean(val))
                          }
                          id={`loc-${opt.value}`}
                          aria-label={opt.label}
                        />
                        <span className="text-sm">{opt.label}</span>
                      </label>
                    );
                  })}
                </div>
                <SelectSeparator className="my-2" />
                <div className="text-xs text-primary">
                  Para la métrica &quot;NOₓ totales&quot;, elegí una sola
                  estación
                </div>
              </PopoverContent>
            </Popover>
          </div>
        </div>
        <div className={FILA_CAMPOS}>
          {/* start date date picker */}
          <div className={CAMPO}>
            <Label className={ETIQUETA} htmlFor="startDate">
              {esMinutal ? "Día" : "Desde"}
            </Label>
            <Popover open={openStartDate} onOpenChange={setOpenStartDate}>
              <PopoverTrigger asChild>
                <Button
                  variant="outline"
                  id="startDate"
                  name="startDate"
                  className={cn("w-44 justify-between font-normal", CONTROL)}
                >
                  {formatDateUI(localFilters.startDate)}
                  <ChevronDownIcon />
                </Button>
              </PopoverTrigger>
              <PopoverContent
                className="w-auto overflow-hidden p-0"
                align="start"
              >
                <Calendar
                  mode="single"
                  selected={
                    localFilters.startDate
                      ? new Date(localFilters.startDate)
                      : undefined
                  }
                  captionLayout="dropdown"
                  onSelect={(date) => {
                    handleChange("startDate", date);
                    setOpenStartDate(false);
                  }}
                />
              </PopoverContent>
            </Popover>
          </div>

          {/* Minutales: franja horaria del día. Resto: fecha "hasta". */}
          {esMinutal ? (
            <HourRangeSelect
              startHour={localFilters.startHour ?? HORA_DESDE_DEFECTO}
              endHour={localFilters.endHour ?? HORA_HASTA_DEFECTO}
              disabled={isLoading}
              onChange={handleChange}
            />
          ) : (
            <div className={CAMPO}>
              <Label className={ETIQUETA} htmlFor="endDate">
                Hasta
              </Label>
              <Popover open={openEndDate} onOpenChange={setOpenEndDate}>
                <PopoverTrigger asChild>
                  <Button
                    variant="outline"
                    id="endDate"
                    name="endDate"
                    className={cn("w-44 justify-between font-normal", CONTROL)}
                  >
                    {formatDateUI(localFilters.endDate)}
                    <ChevronDownIcon />
                  </Button>
                </PopoverTrigger>
                <PopoverContent
                  className="w-auto overflow-hidden p-0"
                  align="start"
                >
                  <Calendar
                    mode="single"
                    selected={
                      localFilters.endDate
                        ? new Date(localFilters.endDate)
                        : undefined
                    }
                    captionLayout="dropdown"
                    onSelect={(date) => {
                      handleChange("endDate", date);
                      setOpenEndDate(false);
                    }}
                  />
                </PopoverContent>
              </Popover>
            </div>
          )}
          <Button className={BOTON} onClick={handleApply} disabled={isLoading}>
            {/* «Consultar», con la lupa: el verbo de una consulta armada con
                campos (Grafana y CloudWatch dicen «Run query»), y el mismo botón
                en Explorador y Descargas. Mientras consulta, el spinner. */}
            {isLoading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Search className="h-4 w-4" aria-hidden />
            )}
            Consultar
          </Button>
        </div>
      </div>
    </div>
  );
}
