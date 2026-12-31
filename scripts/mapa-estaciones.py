# /// script
# requires-python = ">=3.11"
# dependencies = ["numpy>=2", "pyarrow>=18", "shapely>=2.1"]
# ///
"""Dibuja los mapas de /estaciones (BAIRE-177) en public/mapa/.

    uv run scripts/mapa-estaciones.py [carpeta-para-los-datos]

- calles.svg: calles, trenes, agua y parques. Es el fondo de la página de cada
  estación, el mismo para todas: la página lo corre hasta que su cabina cae en
  el encabezado.
- ciudad.svg: el contorno de la Ciudad y sus barrios, para la lista de
  estaciones.

No llevan las cabinas: su posición sale de airedb (dim.sites) y la dibuja el
portal. Hay que volver a correrlo para actualizar las calles, o si una cabina
queda fuera del recorte. Si cambian el recorte o la escala, cambian también las
constantes de lib/location/mapa.ts (las compara tests/lib/location/mapa.test.ts).

Datos: OpenStreetMap, por Overture Maps (licencia ODbL: la página lleva el
crédito a la vista). El bucket es público, no pide credenciales.
"""

import json
import math
import sys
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

# El recorte del fondo: llega a 7 km de cualquiera de las cabinas hacia los
# costados y hacia abajo, lo que muestra un monitor de 27" a pantalla completa. Los
# bordes se desvanecen, por si la ventana es más ancha.
OESTE, ESTE, NORTE, SUR = -58.533, -58.275, -34.58, -34.725
DESVANECE = 160
METROS_POR_PX = 6
# A esta latitud un grado de longitud mide esto respecto de uno de latitud.
LATITUD_MEDIA = 34.62
METROS_POR_GRADO = 111320

# Los colores, suavizados al 50 % contra el fondo de la página: es lo más fuerte
# que deja la hora con 4,5 de contraste y el borde de alarma de Frentes con 3.
FONDO = "#f9fafb"
SUAVIZADO = 0.5
COLORES = {
    "agua": "#cfe6ea",
    "verde": "#dbeadd",
    "tren": "#b9c7cf",
    "calle": "#dbe4e9",
    "avenida": "#c3d0d8",
    "autopista": "#a9bac4",
}
ANCHOS = {"tren": 1, "calle": 0.9, "avenida": 1.4, "autopista": 2.4}
CLASES = {
    "calle": ("residential", "living_street", "unclassified", "pedestrian"),
    "avenida": ("secondary", "tertiary"),
    "autopista": ("motorway", "trunk", "primary"),
}


def bajar(tema, tipo, carpeta):
    """Los elementos de Overture que tocan el recorte, guardados para la próxima."""
    archivo = carpeta / f"{tipo}-{VERSION}.json"
    if not archivo.exists():
        s3 = fs.S3FileSystem(anonymous=True, region="us-west-2")
        datos = ds.dataset(
            f"overturemaps-us-west-2/release/{VERSION}/theme={tema}/type={tipo}/",
            filesystem=s3,
            format="parquet",
        )
        en_recorte = (
            (pc.field("bbox", "xmin") < ESTE)
            & (pc.field("bbox", "xmax") > OESTE)
            & (pc.field("bbox", "ymin") < NORTE)
            & (pc.field("bbox", "ymax") > SUR)
        )
        filas = datos.to_table(
            columns=["subtype", "class", "names", "geometry"], filter=en_recorte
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


def a_px(puntos):
    """De grados a píxeles del fondo; la misma cuenta que lib/location/mapa.ts."""
    lon, lat = puntos[:, 0], puntos[:, 1]
    por_grado = METROS_POR_GRADO / METROS_POR_PX
    x = (lon - OESTE) * por_grado * math.cos(math.radians(LATITUD_MEDIA))
    return np.column_stack([x, (NORTE - lat) * por_grado])


def trazo(geometria):
    """El atributo `d`, en décimas de píxel y con pasos relativos: pesa la mitad."""
    partes = []

    def linea(puntos, cierra=False):
        px = [(round(x * 10), round(y * 10)) for x, y in puntos]
        if cierra:
            px.pop()
        pasos = [
            (b[0] - a[0], b[1] - a[1]) for a, b in zip(px, px[1:]) if a != b
        ]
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


def suave(color):
    canales = [
        round(int(color[i : i + 2], 16) * SUAVIZADO + int(FONDO[i : i + 2], 16) * (1 - SUAVIZADO))
        for i in (1, 3, 5)
    ]
    return "#" + "".join(f"{c:02x}" for c in canales)


def guardar(nombre, ancho, alto, contenido, caja=None):
    x, y, w, h = caja or (0, 0, ancho, alto)
    svg = (
        "<!-- © OpenStreetMap contributors (ODbL), Overture Maps Foundation. "
        "Generado por scripts/mapa-estaciones.py -->"
        f'<svg xmlns="http://www.w3.org/2000/svg" width="{ancho}" height="{alto}" '
        f'viewBox="{x * 10} {y * 10} {w * 10} {h * 10}">{contenido}</svg>\n'
    )
    (SALIDA / nombre).write_text(svg)
    print(nombre, f"{ancho}×{alto} px, {len(svg) // 1024} KB")


def calles(segmentos, agua, usos):
    ancho, alto = (round(v) for v in a_px(np.array([[ESTE, SUR]]))[0])
    recorte = box(-20, -20, ancho + 20, alto + 20)

    def area(formas, minimo):
        junta = unary_union([g.buffer(0) for g in formas]).intersection(recorte)
        junta = junta.simplify(0.5)
        return unary_union(
            [g for g in getattr(junta, "geoms", [junta]) if g.area > minimo]
        )

    def lineas(formas):
        cortadas = [
            parte
            for g in formas
            if g.intersects(recorte)
            for parte in getattr(g.intersection(recorte), "geoms", [g.intersection(recorte)])
            if parte.geom_type == "LineString"
        ]
        return linemerge(MultiLineString(cortadas)).simplify(0.6)

    es_area = lambda g: "Polygon" in g.geom_type  # noqa: E731
    capas = [
        # Las piletas quedan afuera; los diques y las dársenas no.
        ("agua", area([g for s, _, _, g in agua if es_area(g) and (s != "human_made" or g.area > 555)], 12)),
        ("verde", area([g for s, _, _, g in usos if es_area(g) and s in ("park", "golf", "cemetery", "protected")], 12)),
        ("calle", lineas([g for s, c, _, g in segmentos if s == "road" and c in CLASES["calle"]])),
        ("tren", lineas([g for s, c, _, g in segmentos if s == "rail" and c == "standard_gauge"])),
        ("avenida", lineas([g for s, c, _, g in segmentos if s == "road" and c in CLASES["avenida"]])),
        ("autopista", lineas([g for s, c, _, g in segmentos if s == "road" and c in CLASES["autopista"]])),
    ]
    contenido = ""
    for nombre, geometria in capas:
        color = suave(COLORES[nombre])
        if nombre in ANCHOS:
            guion = ' stroke-dasharray="30 20"' if nombre == "tren" else ""
            contenido += f'<path stroke="{color}" stroke-width="{ANCHOS[nombre] * 10:g}"{guion} d="{trazo(geometria)}"/>'
        else:
            contenido += f'<path fill="{color}" fill-rule="evenodd" d="{trazo(geometria)}"/>'
    # Los dos costados y el borde de abajo, hacia el color de la página.
    w, h, d = ancho * 10, alto * 10, DESVANECE * 10
    borde = (
        f'<linearGradient id="b" x1="1" x2="0"><stop stop-color="{FONDO}" stop-opacity="0"/>'
        f'<stop offset="1" stop-color="{FONDO}"/></linearGradient>'
    )
    tapas = "".join(
        f'<rect width="{d}" height="{largo}" fill="url(#b)" transform="{giro}"/>'
        for largo, giro in (
            (h, ""),
            (h, f"rotate(180 {w / 2:g} {h / 2:g})"),
            (w, f"translate(0 {h}) rotate(-90)"),
        )
    ).replace(' transform=""', "")
    guardar(
        "calles.svg",
        ancho,
        alto,
        f'<g fill="none" stroke-linecap="round" stroke-linejoin="round">{contenido}</g>{borde}{tapas}',
    )


def ciudad(divisiones):
    """En los mismos píxeles que el fondo, achicado: la cuenta es la misma."""
    comunas = [g for s, _, n, g in divisiones if s == "locality" and n.startswith("Comuna ")]
    # El margen que va y viene cierra las rendijas entre comunas.
    contorno = unary_union([g.buffer(1.5) for g in comunas]).buffer(-1.5)
    barrios = [
        g
        for s, _, _, g in divisiones
        if s in ("neighborhood", "macrohood")
        and g.area > 11000
        and g.representative_point().within(contorno)
    ]
    x0, y0, x1, y1 = contorno.bounds
    x, y = math.floor(x0) - 20, math.floor(y0) - 20
    w, h = math.ceil(x1) + 20 - x, math.ceil(y1) + 20 - y
    limites = linemerge(unary_union([g.boundary for g in barrios]))
    borde = trazo(contorno.simplify(4))
    guardar(
        "ciudad.svg",
        w,
        h,
        '<g stroke-linejoin="round">'
        f'<path fill="#e6edf1" d="{borde}"/>'
        f'<path fill="none" stroke="#cbd7de" stroke-width="85" d="{trazo(limites.simplify(4))}"/>'
        f'<path fill="none" stroke="#8fa5b1" stroke-width="150" d="{borde}"/></g>',
        (x, y, w, h),
    )
    print(f"  recorte de la Ciudad: x {x}, y {y}, {w}×{h}")


if __name__ == "__main__":
    carpeta = Path(sys.argv[1] if len(sys.argv) > 1 else "/tmp/mapa-estaciones")
    carpeta.mkdir(parents=True, exist_ok=True)
    SALIDA.mkdir(parents=True, exist_ok=True)
    with ThreadPoolExecutor(4) as hilos:
        segmentos, agua, usos, divisiones = hilos.map(
            lambda t: bajar(*t, carpeta),
            [
                ("transportation", "segment"),
                ("base", "water"),
                ("base", "land_use"),
                ("divisions", "division_area"),
            ],
        )
    calles(segmentos, agua, usos)
    ciudad(divisiones)
