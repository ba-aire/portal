import {
  Archive,
  ArrowRight,
  History,
  type LucideIcon,
  MapPin,
  Plus,
  RefreshCw,
  Truck,
  Undo2,
  Wrench,
} from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { Badge } from "@/components/ui/badge";
import type {
  CatalogoInventario,
  Movimiento,
  TipoEnLog,
} from "@/lib/inventario/models";
import {
  detalleMovimiento,
  ETIQUETA_PROCEDENCIA,
  ETIQUETA_TIPO,
  formatearBuenosAires,
} from "@/lib/inventario/presentacion";
import type { Mantenimiento } from "@/lib/mantenimiento/models";
import {
  dondeSeHizo,
  estadoDe,
  historiaDelEquipo,
  textoDuracion,
} from "@/lib/mantenimiento/presentacion";
import { cn } from "@/lib/utils";
import { BadgeMantenimiento } from "../../mantenimiento/components/badge-mantenimiento";
import AnularMovimiento from "./anular-movimiento";
import { BadgeEstado } from "./badge-estado";
import { LINK_FICHA, Tarjeta } from "./ficha";

const ICONO: Record<TipoEnLog, LucideIcon> = {
  alta: Plus,
  instalacion: MapPin,
  mudanza: ArrowRight,
  retiro: Truck,
  ubicacion: Truck,
  cambio_estado: RefreshCw,
  baja: Archive,
  anulacion: Undo2,
};

const mayuscula = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
/** «En La Boca · NOx. Vuelve reparado»: dos textos seguidos, sin doblar el punto. */
const seguidos = (a: string, b: string | null) =>
  [mayuscula(a), b].filter(Boolean).join(". ");

/** Una entrada de la línea de tiempo: qué fue, cuándo, el texto y quién lo registró. */
function Entrada({
  icono: Icono,
  titulo,
  cuando,
  apagada,
  pie,
  accion,
  children,
}: {
  icono: LucideIcon;
  titulo: ReactNode;
  /** Null en una anulación: no pasó en la estación, solo se registró. */
  cuando: string | null;
  /** Lo anulado y las anulaciones: no cuentan. */
  apagada: boolean;
  pie: ReactNode;
  accion?: ReactNode;
  children: ReactNode;
}) {
  return (
    <li className="group relative flex gap-3 pb-5 last:pb-1">
      {/* La línea que une una entrada con la siguiente. */}
      <span
        aria-hidden
        className="absolute top-8 bottom-0 left-[13.5px] w-px bg-border group-last:hidden"
      />
      <span
        aria-hidden
        className="grid size-7 shrink-0 place-items-center rounded-full border border-border bg-hoja text-primary/70"
      >
        <Icono className="size-3.5" />
      </span>
      <div className="min-w-0 flex-1 pt-0.5">
        <div className="flex flex-wrap items-baseline justify-between gap-x-4">
          <h3
            className={cn(
              "flex flex-wrap items-center gap-2 text-sm font-semibold",
              apagada ? "text-muted-foreground" : "text-primary",
            )}
          >
            {titulo}
          </h3>
          {cuando && (
            <time
              dateTime={cuando}
              className="text-xs text-muted-foreground tabular-nums"
            >
              {formatearBuenosAires(cuando)}
            </time>
          )}
        </div>
        <div
          className={cn(
            "mt-0.5 text-sm whitespace-pre-wrap",
            apagada ? "text-muted-foreground" : "text-primary/80",
          )}
        >
          {children}
        </div>
        <div className="mt-1 flex min-h-5 items-center justify-between gap-3 text-xs text-muted-foreground">
          <span className="min-w-0 break-words">{pie}</span>
          {accion}
        </div>
      </div>
    </li>
  );
}

function EntradaMovimiento({
  m,
  catalogo,
  puedeEditar,
  onAnulado,
}: {
  m: Movimiento;
  catalogo: CatalogoInventario | null;
  puedeEditar: boolean;
  onAnulado: () => void;
}) {
  // En qué estado quedó lo dice la base (data V32): null si no cuenta.
  const estado = m.estado_resultante;
  return (
    <Entrada
      icono={ICONO[m.tipo]}
      cuando={m.instante}
      apagada={m.anulado || m.tipo === "anulacion"}
      titulo={
        <>
          {ETIQUETA_TIPO[m.tipo]}
          {m.anulado && <Badge variant="outline">Anulado</Badge>}
          {estado && <BadgeEstado estado={estado} catalogo={catalogo} />}
        </>
      }
      pie={
        <>
          #{m.movimiento_id}, lo registró {m.registrado_por} el{" "}
          {formatearBuenosAires(m.registrado_en)}
          {m.procedencia !== "portal" && (
            <Badge variant="secondary" className="ml-2">
              {ETIQUETA_PROCEDENCIA[m.procedencia]}
            </Badge>
          )}
        </>
      }
      accion={
        puedeEditar &&
        m.anulable && <AnularMovimiento movimiento={m} onAnulado={onAnulado} />
      }
    >
      {seguidos(detalleMovimiento(m, catalogo ?? {}), m.motivo)}
    </Entrada>
  );
}

/**
 * Un mantenimiento en la historia (data V34), con el link a su ficha, donde se
 * cierra, se reabre o se anula. No se anula acá: no es un movimiento.
 */
function EntradaMantenimiento({ m }: { m: Mantenimiento }) {
  const donde = [
    dondeSeHizo(m),
    m.anulado ? null : textoDuracion(m).toLowerCase(),
    m.repuestos.length > 0
      ? `${m.repuestos.length} ${m.repuestos.length === 1 ? "repuesto" : "repuestos"}`
      : null,
  ]
    .filter(Boolean)
    .join(", ");
  return (
    <Entrada
      icono={Wrench}
      cuando={m.inicio}
      apagada={m.anulado}
      titulo={
        <>
          <Link
            href={`/mantenimiento/registro/${m.mantenimiento_id}`}
            className={LINK_FICHA}
          >
            {m.tipo_nombre} #{m.mantenimiento_id}
          </Link>
          <BadgeMantenimiento estado={estadoDe(m)} />
        </>
      }
      pie={
        <>
          Lo registró {m.registrado_por} el{" "}
          {formatearBuenosAires(m.registrado_en)}
        </>
      }
    >
      {seguidos(donde, m.descripcion)}
      {m.trabajo && <div>Se hizo: {m.trabajo}</div>}
    </Entrada>
  );
}

/**
 * La historia de un equipo, de lo más nuevo a lo más viejo (BAIRE-189): sus
 * movimientos y sus mantenimientos en una sola línea de tiempo. Es también la
 * bitácora: cada entrada dice qué pasó, cuándo, por qué, en qué estado quedó,
 * su número y quién lo registró y cuándo. Una anulación es su propia entrada,
 * y la anulada queda en gris con su marca.
 */
export default function HistoriaEquipo({
  movimientos,
  mantenimientos,
  catalogo,
  puedeEditar,
  onAnulado,
}: {
  movimientos: Movimiento[];
  mantenimientos: Mantenimiento[];
  /** Los nombres de cabinas, sitios y estados; null si no se pudo leer. */
  catalogo: CatalogoInventario | null;
  puedeEditar: boolean;
  onAnulado: () => void;
}) {
  return (
    <Tarjeta titulo="Historia" nota="Horas de Buenos Aires" icono={History}>
      <ol className="py-2">
        {historiaDelEquipo(movimientos, mantenimientos).map((e) =>
          e.tipo === "mantenimiento" ? (
            <EntradaMantenimiento
              key={`m${e.mantenimiento.mantenimiento_id}`}
              m={e.mantenimiento}
            />
          ) : (
            <EntradaMovimiento
              key={e.movimiento.movimiento_id}
              m={e.movimiento}
              catalogo={catalogo}
              puedeEditar={puedeEditar}
              onAnulado={onAnulado}
            />
          ),
        )}
      </ol>
    </Tarjeta>
  );
}
