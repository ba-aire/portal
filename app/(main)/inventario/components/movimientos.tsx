"use client";

import { useMemo, useState } from "react";
import type { CatalogoInventario, TipoEnLog } from "@/lib/inventario/models";
import { ETIQUETA_TIPO, nombreAparato } from "@/lib/inventario/presentacion";
import { Buscador, FilaFiltros, Selector, TODAS } from "./filtros";
import MarcoInventario from "./marco";
import TablaMovimientos from "./tabla-movimientos";
import { useInventario } from "./use-inventario";

const TIPOS = Object.entries(ETIQUETA_TIPO).map(([valor, texto]) => ({
  valor,
  texto,
}));

/** La bitácora completa: cada alta, instalación, mudanza, retiro y anulación. */
export default function Movimientos({
  catalogo,
  puedeEditar,
}: {
  catalogo: CatalogoInventario | null;
  puedeEditar: boolean;
}) {
  const [estacion, setEstacion] = useState(TODAS);
  const [tipo, setTipo] = useState(TODAS);
  const [texto, setTexto] = useState("");
  // La estación filtra en la base (el log puede ser largo); el resto, acá.
  const { movimientos, error, cargando, recargar } = useInventario({
    movimientos: true,
    station_code: estacion === TODAS ? null : estacion,
  });

  const estaciones = catalogo?.estaciones ?? [];
  const visibles = useMemo(() => {
    const t = texto.trim().toLowerCase();
    return (movimientos ?? []).filter(
      (m) =>
        (tipo === TODAS || m.tipo === (tipo as TipoEnLog)) &&
        (t === "" ||
          `${nombreAparato(m)} ${m.motivo} ${m.registrado_por}`
            .toLowerCase()
            .includes(t)),
    );
  }, [movimientos, tipo, texto]);

  return (
    <MarcoInventario
      titulo="Movimientos"
      descripcion="La bitácora del inventario, del más nuevo al más viejo. Solo se puede anular el último movimiento de cada equipo: para corregir uno anterior, se anulan los posteriores y se vuelven a registrar."
      catalogo={catalogo}
      puedeEditar={puedeEditar}
      cargando={cargando}
      error={error}
      onRecargar={recargar}
    >
      <FilaFiltros>
        <Selector
          id="movimientos-estacion"
          etiqueta="Estación"
          valor={estacion}
          onCambio={setEstacion}
          opciones={estaciones.map((e) => ({
            valor: e.station_code,
            texto: e.station_name,
          }))}
        />
        <Selector
          id="movimientos-tipo"
          etiqueta="Movimiento"
          valor={tipo}
          onCambio={setTipo}
          opciones={TIPOS}
          todas="Todos"
          ancho="w-40"
        />
        <Buscador
          id="movimientos-buscar"
          valor={texto}
          onCambio={setTexto}
          placeholder="Equipo, motivo o quién registró"
        />
      </FilaFiltros>

      {movimientos && visibles.length > 0 && (
        <TablaMovimientos
          movimientos={visibles}
          estaciones={estaciones}
          puedeEditar={puedeEditar}
          onAnulado={recargar}
        />
      )}
      {movimientos && visibles.length === 0 && !error && (
        <p className="text-sm text-muted-foreground">
          No hay movimientos con estos filtros.
        </p>
      )}
    </MarcoInventario>
  );
}
