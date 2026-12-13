"use client";

import { ChevronDownIcon, Search } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { z } from "zod";
import HourRangeSelect from "@/components/hour-range-select";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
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
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  filtrosAUrl,
  filtrosDesdeUrl,
  filtrosParaBuscar,
} from "@/lib/descargas/filtros-url";
import { filtrosSchema } from "@/lib/descargas/models";
import { type Estacion, OPCIONES_ESTACION } from "@/lib/estaciones";
import { HORA_DESDE_DEFECTO, HORA_HASTA_DEFECTO } from "@/lib/rango-minutal";

export const promedioOptions = [
  { label: "Minutales", value: "minute" },
  { label: "Horarios", value: "hour" },
];

export interface FiltrosType {
  location: Estacion;
  integration: "hour" | "minute";
  startDate: Date | undefined;
  endDate: Date | undefined;
  // Solo minutales: franja del día elegido (desde 0-23, hasta 1-24 exclusivo).
  startHour?: number;
  endHour?: number;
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

  const esMinutal = localFilters.integration === "minute";

  // Setter genérico de cambios locales y limpieza de errores del campo
  const handleChange = (key: string, value: unknown) => {
    setLocalFilters((prev) => ({ ...prev, [key]: value }));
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
        title="Descargas de datos"
        description="Seleccioná estación, integración y rango de fechas para descargar los datos. Los datos minutales se descargan de a un día, con la franja horaria que elijas."
      />
      {/* Dos grupos, qué y cuándo, que bajan enteros cuando no entran en una
          fila: el botón queda siempre al lado de las fechas (BAIRE-151). */}
      <div className="flex flex-wrap items-end gap-4">
        <div className="flex flex-wrap items-end gap-4">
          {/* Select location */}
          <div className="grid gap-1.5">
            <Label htmlFor="location">Estación</Label>
            <Select
              name="location"
              value={localFilters.location ?? "centenario"}
              onValueChange={(value) => handleChange("location", value)}
              disabled={isLoading}
            >
              <SelectTrigger id="location" className="w-40 bg-white">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {OPCIONES_ESTACION.map((opt) => (
                  <SelectItem key={opt.value} value={opt.value}>
                    {opt.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Select promedio (minutal, horario) */}
          <div className="grid gap-1.5">
            <Label htmlFor="integration">Integración</Label>
            <Select
              name="integration"
              value={localFilters.integration ?? ""}
              onValueChange={(value) => handleChange("integration", value)}
              disabled={isLoading}
            >
              <SelectTrigger id="integration" className="w-36 bg-white">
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
        </div>
        <div className="flex flex-wrap items-end gap-4">
          {/* start date date picker */}
          <div className="grid gap-1.5">
            <Label htmlFor="startDate">{esMinutal ? "Día" : "Desde"}</Label>
            <Popover open={openStartDate} onOpenChange={setOpenStartDate}>
              <PopoverTrigger asChild>
                <Button
                  variant="outline"
                  name="startDate"
                  id="startDate"
                  className="w-44 justify-between bg-white font-normal"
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
            <div className="grid gap-1.5">
              <Label htmlFor="endDate">Hasta</Label>
              <Popover open={openEndDate} onOpenChange={setOpenEndDate}>
                <PopoverTrigger asChild>
                  <Button
                    variant="outline"
                    name="endDate"
                    id="endDate"
                    className="w-44 justify-between bg-white font-normal"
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
          <Button onClick={handleApply} disabled={isLoading}>
            <Search className="h-4 w-4" />
            Buscar datos
          </Button>
        </div>
      </div>
    </div>
  );
}
