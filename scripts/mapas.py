# /// script
# requires-python = ">=3.11"
# dependencies = ["numpy>=2", "pyarrow>=18", "shapely>=2.1"]
# ///
"""Dibuja los mapas del portal en public/mapa/.

    uv run scripts/mapas.py [carpeta-para-los-datos]

- ica.json: el mapa del ICA (BAIRE-179): agua, verde, avenidas, trenes, el borde
  de la Ciudad y los nombres de partidos y barrios. GeoJSON.
- ica-calles.json: las calles comunes de la Ciudad y alrededores. Va aparte
  porque el mapa lo pide recién al acercarse.
- ciudad.svg: el contorno de la Ciudad y sus barrios, para la lista de
  estaciones de /estaciones (BAIRE-177).

No llevan las cabinas: su posición sale de airedb (dim.sites) y la dibuja el
portal. Los colores del mapa del ICA tampoco están acá, sino en lib/ica/mapa.ts.
Hay que volver a correrlo solo para actualizar las calles. Si cambian los
recortes o la escala, cambian también las constantes de lib/ica/mapa.ts y
lib/location/mapa.ts (las comparan los tests).

Datos: OpenStreetMap, por Overture Maps (licencia ODbL: las páginas llevan el
crédito a la vista). El bucket es público, no pide credenciales.
"""

import json
import math
import sys
from collections import defaultdict
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import numpy as np
import pyarrow.compute as pc
import pyarrow.dataset as ds
import pyarrow.fs as fs
from shapely import transform, wkb
from shapely.geometry import MultiLineString, box
from shapely.ops import linemerge, unary_union

VERSION = "2026-12-16.0"
SALIDA = Path(__file__).parent.parent / "public" / "mapa"

# Oeste, sur, este, norte. La zona es lo que deja ver el mapa del ICA (ZONA en
# lib/ica/mapa.ts): la Ciudad en el medio, con lugar para un monitor grande.
ZONA = -59.05, -34.98, -57.79, -34.28
CALLES = -58.56, -34.72, -58.31, -34.51

# Se dibuja en píxeles de 6 m desde este punto, y ciudad.svg queda en esa escala.
OESTE, NORTE = -58.533, -34.58
METROS_POR_PX = 6
# A esta latitud un grado de longitud mide esto respecto de uno de latitud.
LATITUD_MEDIA = 34.62
METROS_POR_GRADO = 111320

AVENIDAS = {
    "motorway": "autopista",
    "trunk": "autopista",
    "primary": "principal",
    "secondary": "avenida",
    "tertiary": "avenida",
    "standard_gauge": "tren",
}
COMUNES = ("residential", "living_street", "unclassified", "pedestrian")
VERDES = (
    "park",
    "golf_course",
    "cemetery",
    "nature_reserve",
    "national_park",
    "recreation_ground",
)


def bajar(nombre, tema, tipo, caja, clases, carpeta):
    """Los elementos de Overture que tocan la caja, guardados para la próxima."""
    archivo = carpeta / f"{nombre}-{VERSION}.json"
    if not archivo.exists():
        oeste, sur, este, norte = caja
        s3 = fs.S3FileSystem(anonymous=True, region="us-west-2")
        datos = ds.dataset(
            f"overturemaps-us-west-2/release/{VERSION}/theme={tema}/type={tipo}/",
            filesystem=s3,
            format="parquet",
        )
        filtro = (
            (pc.field("bbox", "xmin") < este)
            & (pc.field("bbox", "xmax") > oeste)
            & (pc.field("bbox", "ymin") < norte)
            & (pc.field("bbox", "ymax") > sur)
        )
        if clases:
            filtro &= pc.field("class").isin(list(clases))
        filas = datos.to_table(
            columns=["subtype", "class", "names", "geometry"], filter=filtro
        ).to_pylist()
        archivo.write_text(
            json.dumps(
                [
                    [
                        f["subtype"],
                        f["class"],
                        (f["names"] or {}).get("primary") or "",
                        f["geometry"].hex(),
                    ]
                    for f in filas
                ]
            )
        )
    return [
        (sub, clase, nombre, transform(wkb.loads(bytes.fromhex(g)), a_px))
        for sub, clase, nombre, g in json.loads(archivo.read_text())
    ]


POR_GRADO = METROS_POR_GRADO / METROS_POR_PX
ESCALA_LON = math.cos(math.radians(LATITUD_MEDIA))


def a_px(puntos):
    """De grados a píxeles; la misma cuenta que lib/location/mapa.ts."""
    lon, lat = puntos[:, 0], puntos[:, 1]
    return np.column_stack(
        [(lon - OESTE) * POR_GRADO * ESCALA_LON, (NORTE - lat) * POR_GRADO]
    )


def a_grados(puntos):
    x, y = puntos[:, 0], puntos[:, 1]
    return np.column_stack([OESTE + x / POR_GRADO / ESCALA_LON, NORTE - y / POR_GRADO])


def caja_px(caja):
    oeste, sur, este, norte = caja
    (x0, y1), (x1, y0) = a_px(np.array([[oeste, sur], [este, norte]]))
    return box(x0, y0, x1, y1)


# --- El mapa del ICA -----------------------------------------------------------


def area(formas, recorte, minimo, tolerancia):
    junta = unary_union([g.buffer(0) for g in formas]).intersection(recorte)
    junta = junta.simplify(tolerancia)
    return [
        g
        for g in getattr(junta, "geoms", [junta])
        if g.geom_type == "Polygon" and g.area > minimo
    ]


def lineas(formas, recorte, tolerancia):
    partes = [
        parte
        for g in formas
        if g.intersects(recorte)
        for parte in getattr(g.intersection(recorte), "geoms", [g.intersection(recorte)])
        if parte.geom_type == "LineString"
    ]
    unidas = linemerge(MultiLineString(partes)).simplify(tolerancia)
    return list(getattr(unidas, "geoms", [unidas]))


def rasgo(tipo, partes, **datos):
    """Un Feature con todas las partes. Cinco decimales de grado: un metro."""

    def puntos(coords):
        grados = np.round(a_grados(np.array(coords)[:, :2]), 5).tolist()
        return [p for i, p in enumerate(grados) if i == 0 or p != grados[i - 1]]

    if tipo == "MultiPolygon":
        coords = [
            [puntos(p.exterior.coords), *(puntos(h.coords) for h in p.interiors)]
            for p in partes
        ]
    elif tipo == "MultiLineString":
        coords = [c for c in (puntos(p.coords) for p in partes) if len(c) > 1]
    else:
        coords = puntos(partes[0].coords)[0]
    return {
        "type": "Feature",
        "properties": datos,
        "geometry": {"type": tipo, "coordinates": coords},
    }


def vias(formas, recorte, tolerancia):
    """Un rasgo por clase y nombre: así el mapa puede escribir el nombre encima."""
    grupos = defaultdict(list)
    for clase, nombre, g in formas:
        grupos[clase, nombre].append(g)
    for (clase, nombre), geometrias in sorted(grupos.items()):
        partes = lineas(geometrias, recorte, tolerancia)
        if partes:
            datos = {"clase": clase} | ({"nombre": nombre} if nombre else {})
            yield rasgo("MultiLineString", partes, **datos)


def guardar_geojson(nombre, rasgos):
    texto = json.dumps(
        {
            "type": "FeatureCollection",
            "attribution": "© OpenStreetMap contributors (ODbL), Overture Maps "
            "Foundation. Generado por scripts/mapas.py",
            "features": rasgos,
        },
        ensure_ascii=False,
        separators=(",", ":"),
    )
    (SALIDA / nombre).write_text(texto)
    print(nombre, f"{len(rasgos)} rasgos, {len(texto.encode()) // 1024} KB")


def mapa_ica(principales, comunes, agua, usos, divisiones, contorno, barrios):
    zona = caja_px(ZONA)
    ciudad = contorno.buffer(250)

    def es_area(g):
        return "Polygon" in g.geom_type

    # Las piletas quedan afuera; los diques y las dársenas no. Fuera de la Ciudad,
    # solo lo que se llega a ver.
    def con_detalle(formas):
        cerca = [g for g in formas if g.intersects(ciudad)]
        lejos = [g for g in formas if not g.intersects(ciudad)]
        return area(cerca, zona, 25, 0.7) + area(lejos, zona, 1500, 3)

    borde = contorno.simplify(2)
    rasgos = [
        rasgo(
            "MultiPolygon",
            con_detalle(
                [g for s, _, _, g in agua if es_area(g) and (s != "human_made" or g.area > 555)]
            ),
            clase="agua",
        ),
        rasgo(
            "MultiPolygon",
            con_detalle([g for _, _, _, g in usos if es_area(g)]),
            clase="verde",
        ),
        rasgo(
            "MultiLineString",
            [g.exterior for g in getattr(borde, "geoms", [borde]) if g.area > 1500],
            clase="borde",
        ),
    ]
    cerca, lejos = [], []
    for _, clase, nombre, g in principales:
        dentro = g.intersects(ciudad)
        if clase == "tertiary" and not dentro:
            continue
        # El nombre se escribe solo en la Ciudad y alrededores: afuera, de cerca, no
        # hay calles que nombrar.
        (cerca if dentro else lejos).append((AVENIDAS[clase], nombre if dentro else "", g))
    rasgos += vias(cerca, zona, 0.7)
    rasgos += vias([v for v in lejos if v[0] != "avenida"], zona, 2.5)
    rasgos += vias([v for v in lejos if v[0] == "avenida"], zona, 4)
    for tipo, nombre, g in [
        # «Barrio River» no es uno de los 48.
        ("barrio", n, g)
        for n, g in barrios
        if not n.startswith("Barrio ")
    ] + [
        ("partido", n, g)
        for s, c, n, g in divisiones
        if s == "county" and c == "land" and not n.startswith("Comuna")
    ]:
        punto = g.intersection(zona).representative_point()
        if not punto.is_empty and (tipo == "barrio" or not punto.within(contorno)):
            corto = nombre.removeprefix("Partido de ").removeprefix("Partido del ")
            rasgos.append(rasgo("Point", [punto], clase=tipo, nombre=corto))
    guardar_geojson("ica.json", rasgos)
    guardar_geojson(
        "ica-calles.json",
        list(vias([("calle", n, g) for _, _, n, g in comunes], caja_px(CALLES), 0.6)),
    )


# --- La Ciudad, para la lista de estaciones ------------------------------------


def trazo(geometria):
    """El atributo `d`, en décimas de píxel y con pasos relativos: pesa la mitad."""
    partes = []

    def linea(puntos, cierra=False):
        px = [(round(x * 10), round(y * 10)) for x, y in puntos]
        if cierra:
            px.pop()
        pasos = [(b[0] - a[0], b[1] - a[1]) for a, b in zip(px, px[1:]) if a != b]
        if pasos:
            texto = " ".join(f"{x} {y}" for x, y in pasos).replace(" -", "-")
            partes.append(f"M{px[0][0]} {px[0][1]}l{texto}{'z' if cierra else ''}")

    for g in getattr(geometria, "geoms", [geometria]):
        if g.geom_type == "Polygon":
            linea(g.exterior.coords, True)
            for hueco in g.interiors:
                linea(hueco.coords, True)
        elif g.geom_type == "LineString":
            linea(g.coords)
    return "".join(partes)


def svg_ciudad(contorno, barrios):
    x0, y0, x1, y1 = contorno.bounds
    x, y = math.floor(x0) - 20, math.floor(y0) - 20
    w, h = math.ceil(x1) + 20 - x, math.ceil(y1) + 20 - y
    limites = linemerge(unary_union([g.boundary for _, g in barrios]))
    borde = trazo(contorno.simplify(4))
    svg = (
        "<!-- © OpenStreetMap contributors (ODbL), Overture Maps Foundation. "
        "Generado por scripts/mapas.py -->"
        f'<svg xmlns="http://www.w3.org/2000/svg" width="{w}" height="{h}" '
        f'viewBox="{x * 10} {y * 10} {w * 10} {h * 10}">'
        '<title>Mapa de la Ciudad de Buenos Aires</title>'
        '<g stroke-linejoin="round">'
        f'<path fill="#e6edf1" d="{borde}"/>'
        f'<path fill="none" stroke="#cbd7de" stroke-width="85" d="{trazo(limites.simplify(4))}"/>'
        f'<path fill="none" stroke="#8fa5b1" stroke-width="150" d="{borde}"/></g></svg>\n'
    )
    (SALIDA / "ciudad.svg").write_text(svg)
    print(f"ciudad.svg x {x}, y {y}, {w}×{h} px, {len(svg) // 1024} KB")


if __name__ == "__main__":
    carpeta = Path(sys.argv[1] if len(sys.argv) > 1 else "/tmp/mapas-portal")
    carpeta.mkdir(parents=True, exist_ok=True)
    SALIDA.mkdir(parents=True, exist_ok=True)
    with ThreadPoolExecutor(5) as hilos:
        principales, comunes, agua, usos, divisiones = hilos.map(
            lambda t: bajar(*t, carpeta),
            [
                ("vias", "transportation", "segment", ZONA, AVENIDAS),
                ("calles", "transportation", "segment", CALLES, COMUNES),
                ("agua", "base", "water", ZONA, None),
                ("usos", "base", "land_use", ZONA, VERDES),
                ("divisiones", "divisions", "division_area", ZONA, None),
            ],
        )
    comunas = [g for s, _, n, g in divisiones if s == "locality" and n.startswith("Comuna ")]
    # El margen que va y viene cierra las rendijas entre comunas.
    contorno = unary_union([g.buffer(1.5) for g in comunas]).buffer(-1.5)
    barrios = [
        (n, g)
        for s, _, n, g in divisiones
        if s in ("neighborhood", "macrohood")
        and g.area > 11000
        and g.representative_point().within(contorno)
    ]
    mapa_ica(principales, comunes, agua, usos, divisiones, contorno, barrios)
    svg_ciudad(contorno, barrios)
