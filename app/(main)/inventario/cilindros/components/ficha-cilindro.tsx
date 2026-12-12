"use client";

import {
  ArrowLeft,
  Cylinder,
  FileBadge,
  FileText,
  History,
  MapPin,
} from "lucide-react";
import Link from "next/link";
import { ConSubindices } from "@/components/con-subindices";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { withBasePath } from "@/lib/base-path";
import {
  formatearFecha,
  textoConcentracion,
  vigencia,
} from "@/lib/inventario/cilindros/presentacion";
import type { CatalogoInventario } from "@/lib/inventario/models";
import { ConDesde, Dato, Tarjeta } from "../../components/ficha";
import MarcoInventario from "../../components/marco";
import { Proveedores } from "../../components/proveedores";
import AdjuntarCertificado from "./adjuntar-certificado";
import { BadgeConectado, BadgeVigencia } from "./badges";
import NuevoCilindro from "./nuevo-cilindro";
import RegistrarMovimientoCilindro from "./registrar-movimiento";
import TablaMovimientosCilindro from "./tabla-movimientos";
import { useCilindros } from "./use-cilindros";

/**
 * La ficha de un cilindro: qué gas tiene y su certificado, dónde está, si está
 * conectado, y su historia. Los movimientos se registran desde acá.
 */
export default function FichaCilindro({
  id,
  catalogo,
  puedeEditar,
}: {
  id: number;
  catalogo: CatalogoInventario | null;
  puedeEditar: boolean;
}) {
  const { cilindros, proveedores, movimientos, error, cargando, recargar } =
    useCilindros({ cilindro_id: id });
  const cilindro = cilindros?.find((c) => c.cilindro_id === id) ?? null;

  return (
    <MarcoInventario
      titulo="Ficha del cilindro"
      descripcion="Su certificado, dónde está, si está conectado y todo lo que se registró de él. Las horas son de Buenos Aires."
      catalogo={catalogo}
      puedeEditar={puedeEditar}
      cargando={cargando}
      error={error}
      onRecargar={recargar}
      acciones={
        puedeEditar && (
          <>
            <Proveedores proveedores={proveedores} onCambio={recargar} />
            {catalogo && (
              <NuevoCilindro
                catalogo={catalogo}
                proveedores={proveedores}
                onProveedores={recargar}
              />
            )}
          </>
        )
      }
    >
      <div>
        <Button variant="outline" size="sm" asChild>
          <Link href="/inventario/cilindros">
            <ArrowLeft />
            Todos los cilindros
          </Link>
        </Button>
      </div>

      {cilindros && !cilindro && !error && (
        <p className="text-sm text-muted-foreground">
          {movimientos && movimientos.length > 0
            ? "Este cilindro ya no está en el inventario: su alta fue anulada. Abajo queda su historia."
            : "No hay ningún cilindro con ese número."}
        </p>
      )}

      {cilindro && (
        <section className="flex flex-wrap items-center gap-4 rounded-lg border border-border bg-white px-4 py-3 shadow-sm">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-md bg-primary text-primary-foreground">
            <Cylinder className="h-5 w-5" aria-hidden />
          </div>
          <div className="min-w-48 flex-1">
            <h2 className="text-lg font-semibold leading-tight text-primary">
              Cilindro{" "}
              <span className="font-mono">{cilindro.numero_cilindro}</span>
            </h2>
            <p className="text-sm text-muted-foreground">
              <ConSubindices texto={cilindro.gas} />
              {" · "}
              {textoConcentracion(cilindro)}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {cilindro.en_uso && <BadgeConectado />}
            {cilindro.de_baja ? (
              <Badge
                variant="outline"
                className="border-muted-foreground/30 bg-muted text-muted-foreground"
              >
                De baja
              </Badge>
            ) : (
              <BadgeVigencia cilindro={cilindro} />
            )}
          </div>
        </section>
      )}

      {cilindro && (
        <div className="grid gap-4 lg:grid-cols-2">
          <Tarjeta titulo="Dónde está" icono={MapPin}>
            <dl className="divide-y divide-border">
              <Dato termino="Ubicación">
                {cilindro.de_baja ? (
                  <ConDesde desde={cilindro.de_baja_desde}>
                    Fuera del inventario
                  </ConDesde>
                ) : (
                  <ConDesde desde={cilindro.ubicado_desde}>
                    {cilindro.sitio_tipo === "cabina"
                      ? `Cabina ${cilindro.sitio_nombre}`
                      : cilindro.sitio_nombre}
                  </ConDesde>
                )}
              </Dato>
              <Dato termino="Conexión">
                {cilindro.en_uso ? (
                  <ConDesde desde={cilindro.en_uso_desde}>
                    <BadgeConectado />
                  </ConDesde>
                ) : (
                  <span className="font-normal text-muted-foreground">
                    No está conectado
                  </span>
                )}
              </Dato>
            </dl>
            {cilindro.de_baja && (
              <p className="mt-1 text-sm text-muted-foreground">
                Dado de baja: no admite movimientos. Si fue un error, se anula
                la baja desde la historia.
              </p>
            )}
            {puedeEditar && catalogo && !cilindro.de_baja && (
              <div className="mt-2 flex flex-wrap gap-2 border-t border-border pt-3 pb-1">
                <RegistrarMovimientoCilindro
                  cilindro={cilindro}
                  catalogo={catalogo}
                  onRegistrado={recargar}
                />
              </div>
            )}
          </Tarjeta>

          <Tarjeta titulo="Certificado" icono={FileBadge}>
            <dl className="divide-y divide-border">
              <Dato termino="Número">
                <span className="font-mono">{cilindro.certificado}</span>
              </Dato>
              <Dato termino="Certificado el">
                {formatearFecha(cilindro.certificado_el)}
              </Dato>
              <Dato termino="Vence el">
                <div className="flex flex-wrap items-center gap-2">
                  {formatearFecha(cilindro.vence_el)}
                  {/* Vigente, el badge repetiría la fecha. */}
                  {!cilindro.de_baja && vigencia(cilindro) !== "vigente" && (
                    <BadgeVigencia cilindro={cilindro} />
                  )}
                </div>
              </Dato>
              <Dato termino="PDF">
                {cilindro.certificado_documento_id !== null ? (
                  <a
                    href={withBasePath(
                      `/api/inventario/documentos/${cilindro.certificado_documento_id}`,
                    )}
                    target="_blank"
                    rel="noopener"
                    className="inline-flex items-center gap-1.5 text-primary underline-offset-4 hover:underline"
                  >
                    <FileText className="h-4 w-4" aria-hidden />
                    {cilindro.certificado_archivo}
                  </a>
                ) : (
                  <span className="font-normal text-muted-foreground">
                    Sin PDF
                  </span>
                )}
              </Dato>
              <Dato termino="Proveedor">
                {cilindro.proveedor ?? (
                  <span className="font-normal text-muted-foreground">
                    Sin dato
                  </span>
                )}
              </Dato>
            </dl>
            {puedeEditar && (
              <div className="mt-2 flex flex-wrap gap-2 border-t border-border pt-3 pb-1">
                <AdjuntarCertificado
                  cilindro={cilindro}
                  onAdjuntado={recargar}
                />
              </div>
            )}
          </Tarjeta>
        </div>
      )}

      {movimientos && movimientos.length > 0 && (
        <section className="space-y-2">
          <h2 className="flex items-center gap-2 text-base font-semibold text-primary">
            <History className="h-4 w-4 text-primary/60" aria-hidden />
            Historia
          </h2>
          <TablaMovimientosCilindro
            movimientos={movimientos}
            puedeEditar={puedeEditar}
            onAnulado={recargar}
          />
        </section>
      )}
    </MarcoInventario>
  );
}
