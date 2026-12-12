"use client";

import { FileText } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { ConSubindices } from "@/components/con-subindices";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { withBasePath } from "@/lib/base-path";
import {
  GASES_CILINDRO,
  VENCE_PRONTO_DIAS,
} from "@/lib/inventario/cilindros/models";
import {
  ESTADOS_FILTRO,
  type EstadoFiltro,
  filtrarCilindros,
  formatearFecha,
  textoConcentracion,
  vigencia,
} from "@/lib/inventario/cilindros/presentacion";
import type { CatalogoInventario } from "@/lib/inventario/models";
import { sitiosActivos } from "@/lib/inventario/presentacion";
import {
  Buscador,
  FilaFiltros,
  Selector,
  TODAS,
} from "../../components/filtros";
import MarcoInventario from "../../components/marco";
import { Proveedores } from "../../components/proveedores";
import { BadgeConectado, BadgeVigencia } from "./badges";
import NuevoCilindro from "./nuevo-cilindro";
import RegistrarMovimientoCilindro from "./registrar-movimiento";
import { useCilindros } from "./use-cilindros";

const NOMBRE_GAS = { co: "CO", no: "NO", so2: "SO₂" } as const;

/** «7 cilindros: 3 conectados, 2 vencidos, 1 vence en 90 días o menos». */
function resumen(
  visibles: { en_uso: boolean; de_baja: boolean; dias_para_vencer: number }[],
  total: number,
) {
  const n = visibles.length;
  const cuenta = n === total ? `${n}` : `${n} de ${total}`;
  const conectados = visibles.filter((c) => c.en_uso).length;
  const activos = visibles.filter((c) => !c.de_baja);
  const vencidos = activos.filter((c) => vigencia(c) === "vencido").length;
  const pronto = activos.filter((c) => vigencia(c) === "vence_pronto").length;
  const partes = [
    conectados > 0 &&
      `${conectados} ${conectados === 1 ? "conectado" : "conectados"}`,
    vencidos > 0 && `${vencidos} ${vencidos === 1 ? "vencido" : "vencidos"}`,
    pronto > 0 &&
      `${pronto} ${pronto === 1 ? "vence" : "vencen"} en ${VENCE_PRONTO_DIAS} días o menos`,
  ].filter(Boolean);
  const cilindros = n === 1 ? "cilindro" : "cilindros";
  return partes.length > 0
    ? `${cuenta} ${cilindros}: ${partes.join(", ")}.`
    : `${cuenta} ${cilindros}.`;
}

/**
 * Todos los cilindros de gas patrón en una tabla, con filtros. Cada uno lleva
 * a su ficha, donde está su certificado y su historia.
 */
export default function Cilindros({
  catalogo,
  puedeEditar,
}: {
  catalogo: CatalogoInventario | null;
  puedeEditar: boolean;
}) {
  const { cilindros, proveedores, error, cargando, recargar } = useCilindros();
  const [texto, setTexto] = useState("");
  const [sitio, setSitio] = useState(TODAS);
  const [gas, setGas] = useState(TODAS);
  const [estado, setEstado] = useState<EstadoFiltro>("activos");

  const visibles = useMemo(
    () =>
      filtrarCilindros(cilindros ?? [], {
        texto,
        sitio: sitio === TODAS ? null : sitio,
        gas: gas === TODAS ? null : gas,
        estado,
      }),
    [cilindros, texto, sitio, gas, estado],
  );

  return (
    <MarcoInventario
      titulo="Cilindros"
      descripcion={`Los cilindros de gas patrón: su certificado, dónde está cada uno y cuáles están conectados. Se marcan los vencidos y los que vencen en ${VENCE_PRONTO_DIAS} días o menos.`}
      catalogo={catalogo}
      puedeEditar={puedeEditar}
      cargando={cargando}
      error={error}
      onRecargar={recargar}
      llenarAlto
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
      <FilaFiltros>
        <Buscador
          id="cilindros-buscar"
          valor={texto}
          onCambio={setTexto}
          placeholder="Número o certificado"
        />
        <Selector
          id="cilindros-sitio"
          etiqueta="Ubicación"
          valor={sitio}
          onCambio={setSitio}
          opciones={sitiosActivos(catalogo?.sitios ?? []).map((s) => ({
            valor: s.sitio_code,
            texto: s.tipo === "cabina" ? `Cabina ${s.nombre}` : s.nombre,
          }))}
        />
        <Selector
          id="cilindros-gas"
          etiqueta="Gas"
          valor={gas}
          onCambio={setGas}
          todas="Todos"
          ancho="w-32"
          opciones={GASES_CILINDRO.map((g) => ({
            valor: g,
            texto: NOMBRE_GAS[g],
          }))}
        />
        <Selector
          id="cilindros-estado"
          etiqueta="Estado"
          valor={estado}
          onCambio={(v) => setEstado(v as EstadoFiltro)}
          todas={null}
          ancho="w-52"
          opciones={ESTADOS_FILTRO.map((e) => ({
            valor: e.valor,
            texto: e.texto,
          }))}
        />
      </FilaFiltros>

      {cilindros && (
        <p className="text-sm text-muted-foreground">
          {resumen(visibles, cilindros.length)}
        </p>
      )}
      {visibles.length > 0 && (
        // Scrollea la tabla, no la página, como la de Equipos.
        <div className="overflow-x-auto rounded-lg border border-border bg-white shadow-sm md:min-h-0 md:overflow-y-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Número</TableHead>
                <TableHead>Gas</TableHead>
                <TableHead className="text-right">Concentración</TableHead>
                <TableHead>Ubicación</TableHead>
                <TableHead>Certificado</TableHead>
                <TableHead>Vencimiento</TableHead>
                <TableHead>Proveedor</TableHead>
                {puedeEditar && <TableHead />}
                <TableHead>
                  <span className="sr-only">Ficha</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {visibles.map((c) => (
                <TableRow key={c.cilindro_id}>
                  <TableCell className="whitespace-nowrap font-mono text-xs">
                    <Link
                      href={`/inventario/cilindros/${c.cilindro_id}`}
                      className="text-primary underline-offset-4 hover:underline"
                    >
                      {c.numero_cilindro}
                    </Link>
                  </TableCell>
                  <TableCell className="whitespace-nowrap font-medium text-primary">
                    <ConSubindices texto={c.gas} />
                  </TableCell>
                  <TableCell className="whitespace-nowrap text-right tabular-nums">
                    {textoConcentracion(c)}
                  </TableCell>
                  <TableCell>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="whitespace-nowrap">
                        {c.de_baja ? "De baja" : (c.sitio_nombre ?? "—")}
                      </span>
                      {c.en_uso && <BadgeConectado />}
                    </div>
                  </TableCell>
                  <TableCell className="whitespace-nowrap">
                    <div className="flex items-center gap-1.5">
                      <span className="font-mono text-xs">{c.certificado}</span>
                      {c.certificado_documento_id !== null && (
                        <a
                          href={withBasePath(
                            `/api/inventario/documentos/${c.certificado_documento_id}`,
                          )}
                          target="_blank"
                          rel="noopener"
                          className="text-primary hover:text-secondary"
                          title={`Abrir el PDF (${c.certificado_archivo})`}
                          aria-label={`PDF del certificado ${c.certificado}`}
                        >
                          <FileText className="h-4 w-4" />
                        </a>
                      )}
                    </div>
                    <div className="text-xs text-muted-foreground">
                      del {formatearFecha(c.certificado_el)}
                    </div>
                  </TableCell>
                  <TableCell>
                    {c.de_baja ? (
                      <span className="whitespace-nowrap text-muted-foreground">
                        {formatearFecha(c.vence_el)}
                      </span>
                    ) : (
                      <BadgeVigencia cilindro={c} />
                    )}
                  </TableCell>
                  <TableCell className="whitespace-nowrap">
                    {c.proveedor ?? (
                      <span className="text-muted-foreground">—</span>
                    )}
                  </TableCell>
                  {puedeEditar && (
                    <TableCell className="text-right">
                      {catalogo && (
                        <RegistrarMovimientoCilindro
                          cilindro={c}
                          catalogo={catalogo}
                          onRegistrado={recargar}
                        />
                      )}
                    </TableCell>
                  )}
                  <TableCell className="w-0 pr-3 text-right">
                    <Button variant="outline" size="sm" asChild>
                      <Link
                        href={`/inventario/cilindros/${c.cilindro_id}`}
                        aria-label={`Ficha del cilindro ${c.numero_cilindro}`}
                      >
                        <FileText />
                        Ficha
                      </Link>
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
      {cilindros && visibles.length === 0 && !error && (
        <p className="text-sm text-muted-foreground">
          {cilindros.length === 0
            ? "Todavía no hay cilindros en el inventario."
            : "No hay cilindros con estos filtros."}
        </p>
      )}
    </MarcoInventario>
  );
}
