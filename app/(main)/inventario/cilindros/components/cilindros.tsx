"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { ConSubindices } from "@/components/con-subindices";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { fabricantesConocidos } from "@/lib/inventario/cilindros/formulario";
import {
  type Cilindro,
  GASES_CILINDRO,
  VENCE_PRONTO_DIAS,
} from "@/lib/inventario/cilindros/models";
import {
  ESTADOS_FILTRO,
  type EstadoFiltro,
  filtrarCilindros,
  textoConcentracion,
  textoNumero,
  USOS_FILTRO,
  type UsoCilindro,
  VIGENCIAS_FILTRO,
  type Vigencia,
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
import {
  BotonVerFicha,
  LISTA_TARJETAS,
  TarjetaInventario,
} from "../../components/tarjeta";
import { UsoDelCilindro } from "../../components/uso";
import { Vencimiento } from "./badges";
import NuevoCilindro from "./nuevo-cilindro";
import RegistrarMovimientoCilindro from "./registrar-movimiento";
import { useCilindros } from "./use-cilindros";

const NOMBRE_GAS = { co: "CO", no: "NO", so2: "SO₂" } as const;

/** «un año o menos»: el plazo de «próximo a vencer», dicho como se lee. */
const PLAZO_PRONTO =
  VENCE_PRONTO_DIAS === 365
    ? "un año o menos"
    : `${VENCE_PRONTO_DIAS} días o menos`;

/** «7 cilindros: 3 conectados, 2 vencidos, 1 vence en un año o menos». */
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
      `${pronto} ${pronto === 1 ? "vence" : "vencen"} en ${PLAZO_PRONTO}`,
  ].filter(Boolean);
  const cilindros = n === 1 ? "cilindro" : "cilindros";
  return partes.length > 0
    ? `${cuenta} ${cilindros}: ${partes.join(", ")}`
    : `${cuenta} ${cilindros}`;
}

function Ubicacion({ cilindro: c }: { cilindro: Cilindro }) {
  return c.de_baja ? (
    <span className="text-muted-foreground">De baja</span>
  ) : (
    (c.sitio_nombre ?? "—")
  );
}

/**
 * La concentración, a la derecha como todo número de una tabla, con cifras
 * tabulares, y la unidad en gris: así el número es lo que se lee y la columna
 * se ve como una sola. Se probó alinearla por la coma decimal, como una
 * planilla, pero mezcla enteros de miles con decimales chicos (4.005 y 40,25)
 * y dejaba huecos: no hay que sumar ni comparar cifra a cifra cilindros de
 * gases distintos.
 */
function ConcentracionCelda({ cilindro: c }: { cilindro: Cilindro }) {
  return (
    <span className="whitespace-nowrap tabular-nums">
      {textoNumero(c.concentracion)}{" "}
      <span className="text-muted-foreground">{c.unidad}</span>
    </span>
  );
}

function ProveedorCelda({ cilindro: c }: { cilindro: Cilindro }) {
  return c.proveedor ? (
    c.proveedor
  ) : (
    <span className="text-muted-foreground">—</span>
  );
}

const COLUMNA = "whitespace-nowrap pr-3";
const ACCIONES = "w-px whitespace-nowrap pr-3";
// Anchos del marco (`@container/marco`), como en Equipos: la tabla con el texto
// de los botones pide ~995 px; sin él, ~880 (medido con los datos de dev). Debajo,
// una tarjeta por cilindro.
const SOLO_TABLA = "hidden @min-[900px]/marco:block";
const SOLO_TARJETAS = "@min-[900px]/marco:hidden";
const TEXTO_BOTON = "hidden @min-[1010px]/marco:inline";

/**
 * Todos los cilindros de gas patrón en una tabla, con filtros. Cada uno lleva
 * a su ficha, donde está su certificado (con el PDF) y su historia: la tabla
 * no muestra el certificado (BAIRE-152).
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
  const [uso, setUso] = useState(TODAS);
  const [vigenciaFiltro, setVigenciaFiltro] = useState(TODAS);
  const [estado, setEstado] = useState<EstadoFiltro>("activos");

  const visibles = useMemo(
    () =>
      filtrarCilindros(cilindros ?? [], {
        texto,
        sitio: sitio === TODAS ? null : sitio,
        gas: gas === TODAS ? null : gas,
        uso: uso === TODAS ? null : (uso as UsoCilindro),
        vigencia:
          vigenciaFiltro === TODAS ? null : (vigenciaFiltro as Vigencia),
        estado,
      }),
    [cilindros, texto, sitio, gas, uso, vigenciaFiltro, estado],
  );

  return (
    <MarcoInventario
      titulo="Cilindros"
      descripcion={`Los cilindros de gas patrón: dónde está cada uno, cuáles están conectados y cuándo vence su certificado. Debajo de cada vencimiento dice cuánto falta: en ámbar si vence en ${PLAZO_PRONTO}, en rojo si ya venció.`}
      catalogo={catalogo}
      cargando={cargando}
      error={error}
      onRecargar={recargar}
      llenarAlto
      acciones={
        puedeEditar &&
        catalogo && (
          <NuevoCilindro
            catalogo={catalogo}
            proveedores={proveedores}
            onProveedores={recargar}
            fabricantes={fabricantesConocidos(cilindros ?? [])}
          />
        )
      }
    >
      <FilaFiltros
        buscador={
          <Buscador
            id="cilindros-buscar"
            valor={texto}
            onCambio={setTexto}
            placeholder="Número o certificado"
          />
        }
        activos={
          [gas, vigenciaFiltro, sitio, uso].filter((v) => v !== TODAS).length +
          (estado !== "activos" ? 1 : 0)
        }
        onLimpiar={() => {
          setGas(TODAS);
          setVigenciaFiltro(TODAS);
          setSitio(TODAS);
          setUso(TODAS);
          setEstado("activos");
        }}
        resultado={cilindros && resumen(visibles, cilindros.length)}
      >
        <Selector
          id="cilindros-gas"
          etiqueta="Gas"
          valor={gas}
          onCambio={setGas}
          todas="Todos"
          opciones={GASES_CILINDRO.map((g) => ({
            valor: g,
            texto: NOMBRE_GAS[g],
          }))}
        />
        <Selector
          id="cilindros-vigencia"
          etiqueta="Vigencia"
          valor={vigenciaFiltro}
          onCambio={setVigenciaFiltro}
          opciones={VIGENCIAS_FILTRO}
        />
        <Selector
          id="cilindros-sitio"
          etiqueta="Ubicación"
          valor={sitio}
          onCambio={setSitio}
          opciones={sitiosActivos(catalogo?.sitios ?? []).map((s) => ({
            valor: s.sitio_code,
            texto: s.tipo === "cabina" ? `Estación ${s.nombre}` : s.nombre,
          }))}
        />
        <Selector
          id="cilindros-uso"
          etiqueta="Uso"
          valor={uso}
          onCambio={setUso}
          todas="Todos"
          opciones={USOS_FILTRO}
        />
        <Selector
          id="cilindros-estado"
          etiqueta="Estado"
          valor={estado}
          onCambio={(v) => setEstado(v as EstadoFiltro)}
          todas={null}
          predeterminado="activos"
          opciones={ESTADOS_FILTRO.map((e) => ({
            valor: e.valor,
            texto: e.texto,
          }))}
        />
      </FilaFiltros>

      {visibles.length > 0 && (
        // Angosto: una tarjeta por cilindro con lo mismo que la fila.
        <ul className={`${SOLO_TARJETAS} ${LISTA_TARJETAS}`}>
          {visibles.map((c) => (
            <li key={c.cilindro_id}>
              <TarjetaInventario
                href={`/inventario/cilindros/${c.cilindro_id}`}
                titulo={
                  <>
                    <ConSubindices texto={c.gas} /> · {textoConcentracion(c)}
                  </>
                }
                subtitulo={
                  <span className="font-mono">{c.numero_cilindro}</span>
                }
                datos={[
                  ["Ubicación", <Ubicacion key="u" cilindro={c} />],
                  ["Uso", <UsoDelCilindro key="uso" cilindro={c} />],
                  ["Vence", <Vencimiento key="v" cilindro={c} />],
                  ["Proveedor", <ProveedorCelda key="p" cilindro={c} />],
                ]}
                acciones={
                  <>
                    {puedeEditar && catalogo && (
                      <RegistrarMovimientoCilindro
                        cilindro={c}
                        catalogo={catalogo}
                        onRegistrado={recargar}
                        compacto
                      />
                    )}
                    <BotonVerFicha
                      href={`/inventario/cilindros/${c.cilindro_id}`}
                      de={`del cilindro ${c.numero_cilindro}`}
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
                <TableHead className={COLUMNA}>Número</TableHead>
                <TableHead className={COLUMNA}>Gas</TableHead>
                {/* Números a la derecha, como su encabezado; pr-6 la separa
                    de Ubicación, que arranca a la izquierda. */}
                <TableHead className={`${COLUMNA} pr-6 text-right`}>
                  Concentración
                </TableHead>
                <TableHead className={COLUMNA}>Ubicación</TableHead>
                <TableHead className={COLUMNA}>Uso</TableHead>
                <TableHead className={COLUMNA}>Vencimiento</TableHead>
                <TableHead className={COLUMNA}>Proveedor</TableHead>
                <TableHead className={ACCIONES}>
                  <span className="sr-only">Acciones</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {visibles.map((c) => (
                <TableRow key={c.cilindro_id}>
                  <TableCell className={`${COLUMNA} font-mono text-xs`}>
                    <Link
                      href={`/inventario/cilindros/${c.cilindro_id}`}
                      className="text-primary underline-offset-4 hover:underline"
                    >
                      {c.numero_cilindro}
                    </Link>
                  </TableCell>
                  <TableCell className={`${COLUMNA} font-medium text-primary`}>
                    <ConSubindices texto={c.gas} />
                  </TableCell>
                  <TableCell className={`${COLUMNA} pr-6 text-right`}>
                    <ConcentracionCelda cilindro={c} />
                  </TableCell>
                  <TableCell className={COLUMNA}>
                    <Ubicacion cilindro={c} />
                  </TableCell>
                  <TableCell className={COLUMNA}>
                    <UsoDelCilindro cilindro={c} />
                  </TableCell>
                  <TableCell className={COLUMNA}>
                    <Vencimiento cilindro={c} />
                  </TableCell>
                  <TableCell className={COLUMNA}>
                    <ProveedorCelda cilindro={c} />
                  </TableCell>
                  <TableCell className={ACCIONES}>
                    <div className="flex items-center justify-end gap-1.5">
                      {puedeEditar && catalogo && (
                        <RegistrarMovimientoCilindro
                          cilindro={c}
                          catalogo={catalogo}
                          onRegistrado={recargar}
                          compacto
                          claseTexto={TEXTO_BOTON}
                        />
                      )}
                      <BotonVerFicha
                        href={`/inventario/cilindros/${c.cilindro_id}`}
                        de={`del cilindro ${c.numero_cilindro}`}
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
