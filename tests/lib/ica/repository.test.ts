// @vitest-environment node
//
// El repositorio del índice no calcula nada: lee las vistas gold.v_ica_* de
// airedb. Lo que se verifica es lo que no se ve en el resultado y rompe sin
// avisar: que el índice elegido filtre TODA consulta (las vistas traen los dos
// mezclados), que viaje como parámetro, y que la consulta acote por ts_hour
// (sin eso la vista recorre toda la historia).
import { beforeEach, describe, expect, it, vi } from "vitest";

const { queryAiredb, state } = vi.hoisted(() => {
  const state = { filas: [] as unknown[] };
  const queryAiredb = vi.fn(
    async (_sql: string, _params?: unknown[]) => state.filas,
  );
  return { queryAiredb, state };
});

vi.mock("@/db/airedb", () => ({ queryAiredb }));

import {
  fetchConversion,
  fetchEstacionesTipo,
  fetchIcaCategorias,
  fetchIcaDiario,
  fetchIcaEstaciones,
  fetchNombresDeParametros,
  fetchTramosEea,
  fetchTramosEpa,
  VENTANA,
} from "@/lib/ica/repository";

function sqlEmitido(): string {
  return String(queryAiredb.mock.calls[0][0]).replace(/\s+/g, " ");
}

describe("repositorio del índice", () => {
  beforeEach(() => {
    queryAiredb.mockClear();
    state.filas = [];
  });

  describe("fetchIcaEstaciones", () => {
    it("lee la vista horaria por estación", async () => {
      await fetchIcaEstaciones("EPA");

      expect(queryAiredb).toHaveBeenCalledTimes(1);
      expect(sqlEmitido()).toContain("FROM gold.v_ica_horario");
    });

    it("pasa el índice como parámetro, nunca dentro del SQL", async () => {
      await fetchIcaEstaciones("EEA");

      expect(sqlEmitido()).toContain("v.indice = $1");
      expect(sqlEmitido()).not.toContain("EEA");
      expect(queryAiredb.mock.calls[0][1]).toEqual(["EEA", VENTANA]);
    });

    // Sin el filtro por ts_hour, la vista calcula el índice de toda la historia
    // para quedarse con una fila por estación.
    it("acota la búsqueda a una ventana reciente de ts_hour", async () => {
      await fetchIcaEstaciones("EPA");

      expect(sqlEmitido()).toContain("v.ts_hour >= now() - $2::interval");
    });

    it("trae la última hora de cada estación, no todas", async () => {
      await fetchIcaEstaciones("EPA");

      expect(sqlEmitido()).toContain("ORDER BY v.ts_hour DESC LIMIT 1");
    });

    // Una estación sin índice tiene que seguir en el mapa, en gris. Con un JOIN
    // común desaparecería y parecería que la red tiene una estación menos.
    it("parte de dim.stations con LEFT JOIN: no pierde la estación sin índice", async () => {
      await fetchIcaEstaciones("EPA");

      expect(sqlEmitido()).toContain(
        "FROM dim.stations s JOIN dim.sites si ON si.site_id = s.site_id LEFT JOIN LATERAL",
      );
    });

    describe("en una hora", () => {
      const HORA = new Date("2026-11-21T16:00:00.000Z");

      it("busca esa hora exacta, con índice y hora como parámetros", async () => {
        await fetchIcaEstaciones("EEA", HORA);

        expect(sqlEmitido()).toContain("FROM gold.v_ica_horario");
        expect(sqlEmitido()).toContain("v.indice = $1");
        expect(sqlEmitido()).toContain("v.ts_hour = $2::timestamptz");
        expect(sqlEmitido()).not.toContain("EEA");
        expect(sqlEmitido()).not.toContain("2026-11-21");
        expect(queryAiredb.mock.calls[0][1]).toEqual([
          "EEA",
          "2026-11-21T16:00:00.000Z",
        ]);
      });

      // Si cayera a la hora anterior, al mover el selector se repetiría el
      // mismo valor como si fuera de cada hora.
      it("no busca hacia atrás desde ahora", async () => {
        await fetchIcaEstaciones("EPA", HORA);

        expect(sqlEmitido()).not.toContain("now()");
        expect(sqlEmitido()).not.toContain("ORDER BY v.ts_hour DESC");
      });

      it("tampoco pierde la estación sin índice a esa hora", async () => {
        await fetchIcaEstaciones("EPA", HORA);

        expect(sqlEmitido()).toContain(
          "FROM dim.stations s JOIN dim.sites si ON si.site_id = s.site_id LEFT JOIN LATERAL",
        );
      });
    });

    // El detalle de concentraciones es otra lectura de la vista que trae los
    // dos índices: si no filtrara por el mismo $1, una estación de la EPA
    // mostraría también las concentraciones en µg/m³ del europeo.
    describe("el detalle de concentraciones", () => {
      it.each([
        ["la última hora", undefined],
        ["una hora exacta", new Date("2026-11-21T16:00:00.000Z")],
      ])(
        "en %s, lee la vista por contaminante con el mismo índice y la misma hora",
        async (_, hora) => {
          await fetchIcaEstaciones("EEA", hora);

          const sql = sqlEmitido();
          expect(sql).toContain("FROM gold.v_ica_horario_contaminante c");
          expect(sql).toContain("c.indice = $1");
          expect(sql).toContain("c.station_id = s.station_id");
          expect(sql).toContain("c.ts_hour = i.ts_hour");
          expect(sql).toContain("d.concentraciones");
          expect(sql).not.toContain("EEA");
        },
      );

      // Lo medido es el promedio horario válido de esa misma hora: lo que en el
      // europeo se pasó a µg/m³.
      it("trae el promedio horario medido de la misma hora, solo si es válido", async () => {
        await fetchIcaEstaciones("EPA");

        const sql = sqlEmitido();
        expect(sql).toContain("LEFT JOIN gold.v_hourly h");
        expect(sql).toContain("h.ts_hour = c.ts_hour");
        expect(sql).toContain("h.is_valid");
      });
    });

    it("devuelve las filas tal como vienen", async () => {
      state.filas = [{ station_code: "cifa", categoria: 2 }];

      await expect(fetchIcaEstaciones("EPA")).resolves.toEqual(state.filas);
    });
  });

  describe("fetchIcaCategorias", () => {
    it("filtra las categorías por el índice, en orden", async () => {
      await fetchIcaCategorias("EEA");

      expect(sqlEmitido()).toContain("FROM indice.v_categoria");
      expect(sqlEmitido()).toContain("WHERE indice = $1 ORDER BY categoria");
      expect(queryAiredb.mock.calls[0][1]).toEqual(["EEA"]);
    });
  });

  describe("fetchNombresDeParametros", () => {
    it("arma el mapa código -> nombre desde dim.parameters", async () => {
      state.filas = [
        { parameter_code: "no2", display_name: "NO₂" },
        { parameter_code: "pm25", display_name: "PM₂.₅" },
      ];

      await expect(fetchNombresDeParametros()).resolves.toEqual({
        no2: "NO₂",
        pm25: "PM₂.₅",
      });
      expect(sqlEmitido()).toContain("FROM dim.parameters");
    });
  });

  describe('lo del modal "Cómo se calcula"', () => {
    // La tabla guarda también los cortes de PM2.5 de 2012: el modal muestra
    // los que se aplican hoy, no los dos juntos.
    it("fetchTramosEpa: los cortes vigentes hoy, con la categoría de su rango", async () => {
      await fetchTramosEpa();

      const sql = sqlEmitido();
      expect(sql).toContain("FROM indice.epa_aqi a");
      expect(sql).toContain(
        "a.vigente_hasta IS NULL OR a.vigente_hasta > current_date",
      );
      expect(sql).toContain(
        "a.vigente_desde IS NULL OR a.vigente_desde <= current_date",
      );
      expect(sql).toContain("JOIN indice.epa_aqi_categoria k");
    });

    it("fetchEstacionesTipo: el tipo de cada estación, de dim.stations", async () => {
      await fetchEstacionesTipo();

      expect(sqlEmitido()).toContain(
        "SELECT station_code, station_name, station_type FROM dim.stations",
      );
    });

    it("fetchTramosEea: la Tabla 5.2", async () => {
      await fetchTramosEea();

      expect(sqlEmitido()).toContain("FROM indice.eea_eaqi e");
    });

    // El factor lo calcula la misma función que usa la vista: si el portal
    // repitiera la cuenta, podría mostrar un factor distinto del aplicado.
    it("fetchConversion: el factor sale de indice.a_ugm3(), no de una cuenta del portal", async () => {
      await fetchConversion();

      const sql = sqlEmitido();
      expect(sql).toContain("FROM indice.conversion_masa c");
      expect(sql).toContain("indice.a_ugm3(c.parameter_code, 1)");
    });
  });

  describe("fetchIcaDiario", () => {
    const DESDE = new Date("2026-11-02T03:00:00.000Z");

    it("lee el índice diario, con índice, estación y desde como parámetros", async () => {
      await fetchIcaDiario("EEA", "centenario", DESDE);

      const sql = sqlEmitido();
      expect(sql).toContain("FROM gold.v_ica_diario d");
      expect(sql).toContain("d.indice = $1");
      expect(sql).toContain("station_code = $2");
      expect(sql).not.toContain("EEA");
      expect(sql).not.toContain("centenario");
      expect(queryAiredb.mock.calls[0][1]).toEqual([
        "EEA",
        "centenario",
        "2026-11-02T03:00:00.000Z",
      ]);
    });

    // `dia` es una expresión: filtrar por ella recorre toda la historia.
    it("acota por dia_inicio, la columna de gold", async () => {
      await fetchIcaDiario("EPA", "cifa", DESDE);

      expect(sqlEmitido()).toContain("d.dia_inicio >= $3::timestamptz");
      expect(sqlEmitido()).not.toMatch(/d\.dia >=/);
    });
  });
});
