"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { CatalogoInventario } from "@/lib/inventario/models";
import type { Repuesto } from "@/lib/inventario/repuestos/models";
import {
  filtrarRepuestos,
  GENERICOS,
  STOCK_FILTRO,
  type StockFiltro,
} from "@/lib/inventario/repuestos/presentacion";
import {
  Buscador,
  FilaFiltros,
  Selector,
  TODAS,
} from "../../components/filtros";
import MarcoInventario from "../../components/marco";
import {
  BotonVerFicha,
  LISTA_TARJETAS,
  TarjetaInventario,
} from "../../components/tarjeta";
import EditarRepuesto from "./editar-repuesto";
import RegistrarMovimientoRepuesto from "./registrar-movimiento";
import { SirvePara, StockResumido } from "./stock";
import { useRepuestos } from "./use-repuestos";

const ACCIONES = "w-px whitespace-nowrap pr-3";
// Anchos del marco (`@container/marco`), como en Equipos: la tabla con el texto
// de los botones pide ~855 px; sin él, ~740 (la descripción y «Sirve para» se
// parten en líneas). Debajo, una tarjeta por repuesto.
const SOLO_TABLA = "hidden @min-[760px]/marco:block";
const SOLO_TARJETAS = "@min-[760px]/marco:hidden";
const TEXTO_BOTON = "hidden @min-[870px]/marco:inline";

/** «12 repuestos: 3 sin stock». */
function resumen(visibles: Repuesto[], total: number) {
  const n = visibles.length;
  const cuenta = n === total ? `${n}` : `${n} de ${total}`;
  const sin = visibles.filter((r) => r.cantidad_total <= 0).length;
  const repuestos = n === 1 ? "repuesto" : "repuestos";
  return sin > 0
    ? `${cuenta} ${repuestos}: ${sin} sin stock`
    : `${cuenta} ${repuestos}`;
}

/** Las marcas del catálogo, para sugerir en el alta. */
export function marcasDe(repuestos: Repuesto[] | null) {
  return [...new Set((repuestos ?? []).map((r) => r.marca))].sort((a, b) =>
    a.localeCompare(b, "es"),
  );
}

/**
 * El catálogo de repuestos con su stock, en una tabla con filtros. Cada uno
 * lleva a su ficha, donde está su libro.
 */
export default function Repuestos({
  catalogo,
  puedeEditar,
}: {
  catalogo: CatalogoInventario | null;
  puedeEditar: boolean;
}) {
  const { repuestos, proveedores, error, cargando, reintentar, recargar } =
    useRepuestos();
  const [texto, setTexto] = useState("");
  const [modelo, setModelo] = useState(TODAS);
  const [sitio, setSitio] = useState(TODAS);
  const [stock, setStock] = useState<StockFiltro>("todos");

  const visibles = useMemo(
    () =>
      filtrarRepuestos(repuestos ?? [], {
        texto,
        modelo: modelo === TODAS ? null : modelo,
        sitio: sitio === TODAS ? null : sitio,
        stock,
      }),
    [repuestos, texto, modelo, sitio, stock],
  );

  // Solo los modelos y los sitios que aparecen en el catálogo: la lista
  // completa de dim.models tiene decenas que no tienen repuestos.
  const modelos = useMemo(() => {
    const usados = new Set((repuestos ?? []).flatMap((r) => r.model_ids));
    return (catalogo?.modelos ?? []).filter((m) => usados.has(m.model_id));
  }, [repuestos, catalogo]);
  const sitios = useMemo(() => {
    const vistos = new Map<string, string>();
    for (const r of repuestos ?? []) {
      for (const s of r.stock) vistos.set(s.sitio_code, s.sitio_nombre);
    }
    return (catalogo?.sitios ?? []).filter((s) => vistos.has(s.sitio_code));
  }, [repuestos, catalogo]);

  return (
    <MarcoInventario
      titulo="Repuestos"
      descripcion="El catálogo de repuestos y consumibles, con los modelos en que sirven y cuántos hay en cada lugar. El stock cambia con los movimientos: ingresos, traslados y ajustes por conteo."
      catalogo={catalogo}
      cargando={cargando}
      error={error}
      onReintentar={reintentar}
      llenarAlto
      acciones={
        puedeEditar &&
        catalogo && (
          <EditarRepuesto catalogo={catalogo} marcas={marcasDe(repuestos)} />
        )
      }
    >
      <FilaFiltros
        buscador={
          <Buscador
            id="repuestos-buscar"
            valor={texto}
            onCambio={setTexto}
            placeholder="Marca, parte o descripción"
          />
        }
        activos={
          [modelo, sitio].filter((v) => v !== TODAS).length +
          (stock !== "todos" ? 1 : 0)
        }
        onLimpiar={() => {
          setModelo(TODAS);
          setSitio(TODAS);
          setStock("todos");
        }}
        resultado={repuestos && resumen(visibles, repuestos.length)}
      >
        <Selector
          id="repuestos-modelo"
          etiqueta="Sirve para"
          valor={modelo}
          onCambio={setModelo}
          todas="Todos"
          opciones={[
            { valor: GENERICOS, texto: "Solo genéricos" },
            ...modelos.map((m) => ({
              valor: String(m.model_id),
              texto: `${m.marca} ${m.modelo}`,
            })),
          ]}
        />
        <Selector
          id="repuestos-sitio"
          etiqueta="Hay en"
          valor={sitio}
          onCambio={setSitio}
          opciones={sitios.map((s) => ({
            valor: s.sitio_code,
            texto: s.tipo === "cabina" ? `Estación ${s.nombre}` : s.nombre,
          }))}
        />
        <Selector
          id="repuestos-stock"
          etiqueta="Stock"
          valor={stock}
          onCambio={(v) => setStock(v as StockFiltro)}
          todas={null}
          predeterminado="todos"
          opciones={STOCK_FILTRO.map((e) => ({
            valor: e.valor,
            texto: e.texto,
          }))}
        />
      </FilaFiltros>
      {modelo !== TODAS && modelo !== GENERICOS && (
        <p className="-mt-2 text-[13px] text-muted-foreground">
          Con un modelo elegido, también se listan los genéricos.
        </p>
      )}

      {visibles.length > 0 && (
        // Angosto: una tarjeta por repuesto con lo mismo que la fila.
        <ul className={`${SOLO_TARJETAS} ${LISTA_TARJETAS}`}>
          {visibles.map((r) => (
            <li key={r.repuesto_id}>
              <TarjetaInventario
                href={`/inventario/repuestos/${r.repuesto_id}`}
                titulo={r.descripcion}
                subtitulo={
                  <>
                    {r.marca}{" "}
                    <span className="font-mono">{r.numero_parte}</span>
                  </>
                }
                datos={[
                  ["Sirve para", <SirvePara key="s" repuesto={r} />],
                  ["Stock", <StockResumido key="st" repuesto={r} />],
                ]}
                acciones={
                  <>
                    {puedeEditar && catalogo && (
                      <RegistrarMovimientoRepuesto
                        repuesto={r}
                        catalogo={catalogo}
                        proveedores={proveedores}
                        onProveedores={recargar}
                        onRegistrado={recargar}
                        compacto
                      />
                    )}
                    <BotonVerFicha
                      href={`/inventario/repuestos/${r.repuesto_id}`}
                      de={`del repuesto ${r.marca} ${r.numero_parte}`}
                    />
                  </>
                }
              />
            </li>
          ))}
        </ul>
      )}
      {visibles.length > 0 && (
        // Scrollea la tabla, no la página, como la de Equipos.
        <div
          className={`${SOLO_TABLA} overflow-x-auto rounded-lg border border-border bg-white shadow-sm md:min-h-0 md:overflow-y-auto`}
        >
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Repuesto</TableHead>
                <TableHead>Descripción</TableHead>
                <TableHead>Sirve para</TableHead>
                <TableHead>Stock</TableHead>
                <TableHead className={ACCIONES}>
                  <span className="sr-only">Acciones</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {visibles.map((r) => (
                <TableRow key={r.repuesto_id}>
                  <TableCell className="whitespace-nowrap">
                    <Link
                      href={`/inventario/repuestos/${r.repuesto_id}`}
                      className="font-medium text-accion underline-offset-4 hover:underline"
                    >
                      {r.marca}
                    </Link>
                    <div className="font-mono text-xs text-muted-foreground">
                      {r.numero_parte}
                    </div>
                  </TableCell>
                  <TableCell className="min-w-48">{r.descripcion}</TableCell>
                  <TableCell className="min-w-32 text-sm">
                    <SirvePara repuesto={r} />
                  </TableCell>
                  <TableCell className="whitespace-nowrap">
                    <StockResumido repuesto={r} />
                  </TableCell>
                  <TableCell className={ACCIONES}>
                    <div className="flex items-center justify-end gap-1.5">
                      {puedeEditar && catalogo && (
                        <RegistrarMovimientoRepuesto
                          repuesto={r}
                          catalogo={catalogo}
                          proveedores={proveedores}
                          onProveedores={recargar}
                          onRegistrado={recargar}
                          compacto
                          claseTexto={TEXTO_BOTON}
                        />
                      )}
                      <BotonVerFicha
                        href={`/inventario/repuestos/${r.repuesto_id}`}
                        de={`del repuesto ${r.marca} ${r.numero_parte}`}
                        claseTexto={TEXTO_BOTON}
                      />
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
      {repuestos && visibles.length === 0 && !error && (
        <p className="text-sm text-muted-foreground">
          {repuestos.length === 0
            ? "Todavía no hay repuestos en el catálogo."
            : "No hay repuestos con estos filtros."}
        </p>
      )}
    </MarcoInventario>
  );
}
