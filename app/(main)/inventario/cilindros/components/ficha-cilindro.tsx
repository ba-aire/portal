"use client";

import { Cylinder, FileBadge, FileText, History, MapPin } from "lucide-react";
import type { ReactNode } from "react";
import { ConSubindices } from "@/components/con-subindices";
import { Badge } from "@/components/ui/badge";
import { withBasePath } from "@/lib/base-path";
import { fabricantesConocidos } from "@/lib/inventario/cilindros/formulario";
import {
  conMedida,
  formatearFecha,
  textoCertificado,
  textoConcentracion,
  textoNox,
  vigencia,
} from "@/lib/inventario/cilindros/presentacion";
import type { CatalogoInventario } from "@/lib/inventario/models";
import { type NombreCilindro, tituloCilindro } from "@/lib/inventario/titulos";
import { ConDesde, Dato, Tarjeta } from "../../components/ficha";
import MarcoInventario from "../../components/marco";
import { UsoDelCilindro } from "../../components/uso";
import AdjuntarCertificado from "./adjuntar-certificado";
import { BadgeConectado, BadgeVigencia } from "./badges";
import EditarCilindro from "./editar-cilindro";
import RegistrarMovimientoCilindro from "./registrar-movimiento";
import TablaMovimientosCilindro from "./tabla-movimientos";
import { useCilindros } from "./use-cilindros";

/** Un dato que el alta no trajo (o anterior a data V33). */
function oSinDato(valor: ReactNode | null) {
  return (
    valor ?? <span className="font-normal text-muted-foreground">Sin dato</span>
  );
}

/**
 * La ficha de un cilindro: qué gas tiene y su certificado, dónde está, si está
 * conectado, y su historia. Los movimientos se registran desde acá.
 */
export default function FichaCilindro({
  id,
  nombre,
  catalogo,
  puedeEditar,
}: {
  id: number;
  /** Leído en el servidor: el título y la pestaña ya lo llevan al cargar. */
  nombre: NombreCilindro | null;
  catalogo: CatalogoInventario | null;
  puedeEditar: boolean;
}) {
  const { cilindros, proveedores, movimientos, error, cargando, recargar } =
    useCilindros({ cilindro_id: id });
  const cilindro = cilindros?.find((c) => c.cilindro_id === id) ?? null;
  const conNombre: NombreCilindro | null = cilindro ?? nombre;

  return (
    <MarcoInventario
      titulo={conNombre ? tituloCilindro(conNombre) : "Ficha del cilindro"}
      nombrePropio={conNombre !== null}
      descripcion={
        cilindro ? (
          <>
            <ConSubindices texto={cilindro.gas} />
            {" · "}
            {textoConcentracion(cilindro)}
          </>
        ) : conNombre ? (
          <ConSubindices texto={conNombre.gas} />
        ) : (
          "Su certificado, dónde está, si está conectado y todo lo que se registró de él."
        )
      }
      insignia={
        cilindro && (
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
        )
      }
      volver={{ href: "/inventario/cilindros", texto: "Cilindros" }}
      catalogo={catalogo}
      cargando={cargando}
      error={error}
      onRecargar={recargar}
      // Sin «Dar de alta»: es la acción de la lista, no de esta ficha.
    >
      {cilindros && !cilindro && !error && (
        <p className="text-sm text-muted-foreground">
          {movimientos && movimientos.length > 0
            ? "Este cilindro ya no está en el inventario: su alta fue anulada. Abajo queda su historia."
            : "No hay ningún cilindro con ese número."}
        </p>
      )}

      {cilindro && (
        // En dos columnas: «Dónde está» y «Cilindro» a la izquierda, el
        // certificado (el más alto) a la derecha. En una, en ese orden de
        // importancia: dónde está, el certificado, el cilindro.
        <div className="grid items-start gap-4 lg:grid-cols-2">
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
                      ? `Estación ${cilindro.sitio_nombre}`
                      : cilindro.sitio_nombre}
                  </ConDesde>
                )}
              </Dato>
              <Dato termino="Uso">
                <ConDesde
                  desde={cilindro.en_uso ? cilindro.en_uso_desde : null}
                >
                  <UsoDelCilindro cilindro={cilindro} />
                </ConDesde>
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

          <Tarjeta
            titulo="Certificado"
            icono={FileBadge}
            className="lg:col-start-2 lg:row-span-2 lg:row-start-1"
          >
            <dl className="divide-y divide-border">
              <Dato termino="Número">
                <span className="font-mono">{cilindro.certificado}</span>
              </Dato>
              <Dato termino="Concentración">{textoCertificado(cilindro)}</Dato>
              {cilindro.parameter_code === "no" && (
                <Dato termino="NOx">{oSinDato(textoNox(cilindro))}</Dato>
              )}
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
              <Dato termino="Proveedor">{oSinDato(cilindro.proveedor)}</Dato>
            </dl>
            {puedeEditar && (
              <div className="mt-2 flex flex-wrap gap-2 border-t border-border pt-3 pb-1">
                <EditarCilindro
                  cilindro={cilindro}
                  proveedores={proveedores}
                  onProveedores={recargar}
                  fabricantes={fabricantesConocidos(cilindros ?? [])}
                  onEditado={recargar}
                />
                <AdjuntarCertificado
                  cilindro={cilindro}
                  onAdjuntado={recargar}
                />
              </div>
            )}
          </Tarjeta>

          <Tarjeta
            titulo="Cilindro"
            icono={Cylinder}
            className="lg:col-start-1"
          >
            <dl className="divide-y divide-border">
              <Dato termino="Fabricante">{oSinDato(cilindro.fabricante)}</Dato>
              <Dato termino="Válvula">
                {oSinDato(
                  cilindro.valvula_cga && `CGA ${cilindro.valvula_cga}`,
                )}
              </Dato>
              <Dato termino="Presión de llenado">
                {oSinDato(conMedida(cilindro.presion_llenado_psig, "psig"))}
              </Dato>
              <Dato termino="Presión mínima de uso">
                {oSinDato(conMedida(cilindro.presion_minima_psig, "psig"))}
              </Dato>
              <Dato termino="Volumen">
                {oSinDato(conMedida(cilindro.volumen_ft3, "ft³"))}
              </Dato>
              <Dato termino="Número de parte">
                {oSinDato(
                  cilindro.numero_parte && (
                    <span className="font-mono">{cilindro.numero_parte}</span>
                  ),
                )}
              </Dato>
            </dl>
          </Tarjeta>
        </div>
      )}

      {movimientos && movimientos.length > 0 && (
        <section className="space-y-2">
          <h2 className="flex items-center gap-2 text-base font-semibold text-primary">
            <History className="h-4 w-4 text-primary/60" aria-hidden />
            Historia
            <span className="text-xs font-normal text-muted-foreground">
              Horas de Buenos Aires
            </span>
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
