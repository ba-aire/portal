"use client";
import { AlertCircle, FileDown, Loader2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import {
  CAMPO,
  CONTROL,
  ETIQUETA,
  FILA_CAMPOS,
} from "@/components/campos-consulta";
import {
  ESCALA_ESTADO,
  ESCALA_ESTADO_MENSAJE,
  PageHeader,
} from "@/components/page-header";
import { Pagina } from "@/components/pagina";
import { EmpezarConsulta, SinDatos } from "@/components/sin-datos";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import useFetchDescargas from "@/hooks/useFetchDescargas";
import {
  downloadAsCSV,
  downloadAsExcel,
  generateFilename,
} from "@/lib/descargas/file-download";
import { cn } from "@/lib/utils";
import Filtros, { type FiltrosType } from "./components/filters";
import Table from "./components/table";

export default function DescargasPage() {
  const [filters, setFilters] = useState<FiltrosType>({
    integration: "hour",
    location: "centenario",
    startDate: undefined,
    endDate: undefined,
  });
  const [downloadFormat, setDownloadFormat] = useState<"csv" | "xlsx">("xlsx");
  const { data, error, isLoading, fetchDescargas } = useFetchDescargas();

  const handleFetch = (newFilters: FiltrosType) => {
    setFilters(newFilters);
    fetchDescargas(newFilters);
  };

  const handleDownload = async () => {
    if (!data || data.length === 0) {
      toast.error("No hay datos para guardar: buscá primero.");
      return;
    }

    try {
      const filename = generateFilename(filters, downloadFormat);
      if (downloadFormat === "csv") {
        downloadAsCSV(data, filename, filters.integration);
        toast.success(`Archivo CSV guardado: ${filename}`);
      } else if (downloadFormat === "xlsx") {
        await downloadAsExcel(data, filename, filters.integration);
        toast.success(`Archivo Excel guardado: ${filename}`);
      }
    } catch (err) {
      const errorMessage =
        err instanceof Error ? err.message : "No se pudo guardar el archivo.";
      toast.error(errorMessage);
    }
  };
  return (
    <Pagina
      encabezado={
        <PageHeader
          title="Descargas de datos"
          description="Seleccioná estación, integración y rango de fechas para descargar los datos. Los datos minutales se descargan de a un día, con la franja horaria que elijas."
        />
      }
    >
      <Filtros
        currentFilters={filters}
        isLoading={isLoading}
        onFetch={handleFetch}
      />
      {isLoading && (
        <div className="w-full h-full flex flex-col items-center justify-center text-center">
          <div className="p-6 bg-primary/10 rounded-full mb-6">
            <Loader2 className="w-16 h-16 text-primary animate-spin" />
          </div>
          <h3 className={cn("font-bold text-primary mb-3", ESCALA_ESTADO)}>
            Cargando datos
          </h3>
        </div>
      )}
      {error && (
        <div className="w-full h-full flex flex-col items-center justify-center text-center">
          <div className="p-6 bg-destructive/10 rounded-full mb-6 shadow-lg">
            <AlertCircle className="w-16 h-16 text-destructive" />
          </div>
          <h3 className={cn("font-bold text-destructive mb-3", ESCALA_ESTADO)}>
            Ocurrió el siguiente error:
          </h3>
          <p
            className={cn(
              "text-destructive/80 mb-6 max-w-lg",
              ESCALA_ESTADO_MENSAJE,
            )}
          >
            {error}
          </p>
        </div>
      )}
      {Array.isArray(data) && data.length > 0 && !isLoading && !error && (
        <>
          {/* Como la fila de filtros de Validación: el campo con su etiqueta y
              el botón al final. */}
          <div className={FILA_CAMPOS}>
            <div className={CAMPO}>
              <Label className={ETIQUETA} htmlFor="download-format">
                Formato
              </Label>
              <Select
                value={downloadFormat}
                onValueChange={(value: "csv" | "xlsx") =>
                  setDownloadFormat(value)
                }
              >
                <SelectTrigger
                  id="download-format"
                  className={cn("w-32", CONTROL)}
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="xlsx">Excel</SelectItem>
                  <SelectItem value="csv">CSV</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <Button variant="outline" size="sm" onClick={handleDownload}>
              <FileDown className="h-4 w-4" />
              Guardar archivo
            </Button>
          </div>
          <Table data={data} interval={filters.integration} />
        </>
      )}
      {Array.isArray(data) && data.length === 0 && !isLoading && !error && (
        <SinDatos sugerencia="Probá con otro rango de fechas u otra estación." />
      )}
      {data === undefined && !isLoading && !error && (
        <EmpezarConsulta
          icono={FileDown}
          titulo="Elegí qué datos descargar"
          texto="Con la estación, la integración y las fechas, «Buscar» los muestra en una tabla. Desde ahí se guardan en Excel o CSV."
        />
      )}
    </Pagina>
  );
}
