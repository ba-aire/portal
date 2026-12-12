"use client";

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { MAX_PDF_BYTES } from "@/lib/inventario/cilindros/models";

/**
 * Lo que se puede ver de un archivo antes de subirlo: el tamaño y la
 * extensión. Que sea un PDF de verdad lo miran el servidor y la base.
 */
export function problemaDelPdf(archivo: File): string | null {
  if (!/\.pdf$/i.test(archivo.name) && archivo.type !== "application/pdf") {
    return "Tiene que ser un PDF.";
  }
  if (archivo.size > MAX_PDF_BYTES) return "Pesa más de 10 MB.";
  return null;
}

/** Un PDF para subir (el certificado de un cilindro). */
export function CampoPdf({
  id,
  archivo,
  onCambio,
  etiqueta,
}: {
  id: string;
  archivo: File | null;
  onCambio: (archivo: File | null) => void;
  etiqueta: string;
}) {
  const problema = archivo ? problemaDelPdf(archivo) : null;
  return (
    <div className="grid gap-1.5">
      <Label htmlFor={id}>{etiqueta}</Label>
      <Input
        id={id}
        type="file"
        accept="application/pdf,.pdf"
        onChange={(e) => onCambio(e.target.files?.[0] ?? null)}
        aria-invalid={problema ? true : undefined}
        aria-describedby={problema ? `${id}-problema` : undefined}
        className="cursor-pointer file:mr-3 file:cursor-pointer file:text-primary"
      />
      {problema && (
        <p id={`${id}-problema`} className="text-xs text-red-700">
          {problema}
        </p>
      )}
    </div>
  );
}
