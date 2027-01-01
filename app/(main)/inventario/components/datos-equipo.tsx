import Link from "next/link";
import type { ReactNode } from "react";
import {
  ACCION_EQUIPO,
  type CatalogoInventario,
  ESTADO_BAJA,
  type Instrumento,
} from "@/lib/inventario/models";
import {
  fechaBuenosAires,
  proveedorDelEquipo,
  sitioDelEquipo,
  textoEstado,
  textoLimiteDeteccion,
  textoRango,
  ubicadoDesde,
} from "@/lib/inventario/presentacion";
import type { Mantenimiento } from "@/lib/mantenimiento/models";
import {
  textoDuracion,
  textoHace,
  ultimoMantenimiento,
} from "@/lib/mantenimiento/presentacion";
import { LINK_FICHA } from "./ficha";

function Renglon({
  termino,
  nota,
  children,
}: {
  termino: string;
  /** Debajo del valor: desde cuándo, o de dónde sale. */
  nota?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="py-2.5">
      <dt className="text-xs text-muted-foreground">{termino}</dt>
      <dd className="mt-0.5 text-sm font-semibold text-primary">{children}</dd>
      {nota && <dd className="mt-0.5 text-xs text-muted-foreground">{nota}</dd>}
    </div>
  );
}

const desde = (iso: string | null) =>
  iso && `desde el ${fechaBuenosAires(iso)}, ${textoHace(iso)}`;
const sinDato = (texto: string) => (
  <span className="font-normal text-muted-foreground">{texto}</span>
);

/**
 * Los datos de un equipo, al costado de su historia (BAIRE-189). Lo que lo
 * identifica (marca, modelo, serie y clase) está en el título y la bajada, y
 * no se repite. El estado sí: acá dice desde cuándo.
 */
export default function DatosEquipo({
  equipo,
  mantenimientos,
  catalogo,
}: {
  equipo: Instrumento;
  mantenimientos: Mantenimiento[];
  catalogo: CatalogoInventario | null;
}) {
  const nombres = catalogo ?? {};
  const deBaja = equipo.estado === ESTADO_BAJA;
  const ultimo = ultimoMantenimiento(mantenimientos);
  return (
    <section
      aria-label="Datos del equipo"
      className="rounded-lg border border-border bg-white px-4 py-1 shadow-sm"
    >
      <dl className="divide-y divide-border">
        <Renglon termino="Ubicación" nota={desde(ubicadoDesde(equipo))}>
          {sitioDelEquipo(equipo, nombres) ??
            sinDato(deBaja ? "Fuera del inventario" : "Sin ubicar")}
        </Renglon>
        {equipo.estado === "en_mantenimiento" && (
          // Quién lo tiene (data V32): obligatorio en el service, y en el
          // laboratorio solo si lo atiende un proveedor.
          <Renglon termino="Proveedor">
            {proveedorDelEquipo(equipo) ?? sinDato("Ninguno")}
          </Renglon>
        )}
        <Renglon termino="Estado" nota={desde(equipo.estado_desde)}>
          {textoEstado(equipo, nombres) ?? sinDato("Sin estado")}
        </Renglon>
        <Renglon
          termino={
            ultimo?.abierto ? "Mantenimiento abierto" : "Último mantenimiento"
          }
          nota={
            ultimo &&
            (ultimo.abierto
              ? textoDuracion(ultimo)
              : `${fechaBuenosAires(ultimo.fin ?? ultimo.inicio)}, ${textoHace(ultimo.fin ?? ultimo.inicio)}`)
          }
        >
          {ultimo ? (
            <Link
              href={`/mantenimiento/registro/${ultimo.mantenimiento_id}`}
              className={LINK_FICHA}
            >
              {ultimo.tipo_nombre} #{ultimo.mantenimiento_id}
            </Link>
          ) : (
            sinDato("Ninguno registrado")
          )}
        </Renglon>
        {equipo.montado_en_id !== null && (
          // Una bomba en uso (data V34): sigue al equipo donde está.
          <Renglon termino="Montada en">
            <Link
              href={`/inventario/equipos/${equipo.montado_en_id}`}
              className={LINK_FICHA}
            >
              {equipo.montado_en}
            </Link>
          </Renglon>
        )}
        {equipo.bomba_id !== null && (
          <Renglon termino="Bomba">
            <Link
              href={`/inventario/equipos/${equipo.bomba_id}`}
              className={LINK_FICHA}
            >
              {equipo.bomba}
            </Link>
          </Renglon>
        )}
        {equipo.mide && (
          <>
            <Renglon termino="Rango operativo">
              {textoRango(equipo) ?? sinDato("Sin dato")}
            </Renglon>
            <Renglon
              termino="Límite de detección"
              nota={equipo.limite_deteccion_fuente}
            >
              {textoLimiteDeteccion(equipo) ?? sinDato("Sin dato del manual")}
            </Renglon>
          </>
        )}
      </dl>
      {deBaja && (
        <p className="border-t border-border py-2.5 text-xs text-muted-foreground">
          Dado de baja: no admite movimientos. Si fue un error, se anula la baja
          desde la historia.
        </p>
      )}
      {!deBaja && !equipo.sitio_code && (
        <p className="border-t border-border py-2.5 text-xs text-muted-foreground">
          Sin ubicar: se dio de alta o se retiró sin decir a dónde fue. «
          {ACCION_EQUIPO}» dice dónde está y qué hace ahí.
        </p>
      )}
    </section>
  );
}
