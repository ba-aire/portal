import { AlertCircle, Loader2 } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { SESION_VENCIDA } from "@/hooks/useLectura";
import { cn } from "@/lib/utils";

/**
 * Por qué no se pudo leer la lista, y cómo seguir: «Reintentar», o «Ingresar» si
 * venció la sesión. Es el único lugar donde el usuario pide la lectura: el resto
 * de las veces se recarga sola (`useLectura`).
 */
export function ErrorLectura({
  error,
  cargando,
  onReintentar,
}: {
  error: string;
  cargando?: boolean;
  onReintentar?: () => void;
}) {
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
      <p role="alert" className="flex items-center gap-2 text-sm text-red-700">
        <AlertCircle className="h-4 w-4 shrink-0" aria-hidden />
        {error}
      </p>
      {error === SESION_VENCIDA ? (
        <Button asChild variant="outline" size="sm">
          <Link href="/login">Ingresar</Link>
        </Button>
      ) : (
        onReintentar && (
          <Button
            variant="outline"
            size="sm"
            onClick={onReintentar}
            disabled={cargando}
          >
            {cargando && <Loader2 className="animate-spin" aria-hidden />}
            Reintentar
          </Button>
        )
      )}
    </div>
  );
}

/** Se está leyendo lo que el usuario espera. Ocupa el alto de un botón. */
export function Cargando({ textoClassName }: { textoClassName?: string }) {
  return (
    <p
      role="status"
      className="inline-flex h-8 items-center gap-2 text-sm text-muted-foreground"
    >
      <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
      <span className={cn(textoClassName)}>Cargando…</span>
    </p>
  );
}
