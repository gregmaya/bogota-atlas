"""Write a small made-up image layer in the atlas's raster format (docs/contract-notes.md, item 14).

A recipe for producers and a test file for the atlas. The numbers mean nothing: a slope from
west to east that moves with the year, with a round hole of missing data.

    uv run --no-project --with pmtiles --with pillow --with numpy scripts/example-raster.py OUT_FOLDER
"""

import io
import json
import math
import sys
from pathlib import Path

import numpy as np
from PIL import Image
from pmtiles.tile import Compression, TileType, zxy_to_tileid
from pmtiles.writer import Writer

WEST, SOUTH, EAST, NORTH = -74.15, 4.60, -74.05, 4.70
SCALE, OFFSET = 0.001, -1.0  # value = OFFSET + SCALE * raw; raw 0 is no data
MIN_ZOOM, MAX_ZOOM, SIZE = 10, 13, 256
YEARS = [1990, 2005, 2025]


def tile_x(lon, z):
    return (lon + 180) / 360 * 2**z


def tile_y(lat, z):
    s = math.sin(math.radians(lat))
    return (0.5 - math.log((1 + s) / (1 - s)) / (4 * math.pi)) * 2**z


def tile(z, x, y, year):
    """One 256 px tile as lossless WebP: red * 256 + green is the raw number."""
    column = x + (np.arange(SIZE) + 0.5) / SIZE
    row = y + (np.arange(SIZE) + 0.5) / SIZE
    lon = column / 2**z * 360 - 180
    lat = np.degrees(np.arctan(np.sinh(np.pi * (1 - 2 * row / 2**z))))
    lon, lat = np.meshgrid(lon, lat)
    value = (lon - WEST) / (EAST - WEST) * 0.8 + (year - 2025) / 100
    raw = np.clip(np.round((value - OFFSET) / SCALE), 1, 65535).astype(np.uint16)
    outside = (lon < WEST) | (lon > EAST) | (lat < SOUTH) | (lat > NORTH)
    hole = np.hypot(lon + 74.09, lat - 4.65) < 0.008
    raw[outside | hole] = 0
    pixels = np.dstack([raw >> 8, raw & 255, np.zeros_like(raw)]).astype(np.uint8)
    out = io.BytesIO()
    # Opaque and lossless: a lossy or see-through pixel would change the number.
    Image.fromarray(pixels, "RGB").save(out, "WEBP", lossless=True)
    return out.getvalue()


def write(path, year):
    with open(path, "wb") as f:
        writer = Writer(f)
        ids = {}
        for z in range(MIN_ZOOM, MAX_ZOOM + 1):
            for x in range(int(tile_x(WEST, z)), int(tile_x(EAST, z)) + 1):
                for y in range(int(tile_y(NORTH, z)), int(tile_y(SOUTH, z)) + 1):
                    ids[zxy_to_tileid(z, x, y)] = (z, x, y)
        for tile_id in sorted(ids):
            writer.write_tile(tile_id, tile(*ids[tile_id], year))
        header = {
            "tile_type": TileType.WEBP,
            "tile_compression": Compression.NONE,
            "min_zoom": MIN_ZOOM,
            "max_zoom": MAX_ZOOM,
            "min_lon_e7": int(WEST * 1e7),
            "min_lat_e7": int(SOUTH * 1e7),
            "max_lon_e7": int(EAST * 1e7),
            "max_lat_e7": int(NORTH * 1e7),
            "center_zoom": 11,
            "center_lon_e7": int((WEST + EAST) / 2 * 1e7),
            "center_lat_e7": int((SOUTH + NORTH) / 2 * 1e7),
        }
        writer.finalize(header, {})


def both(es, en):
    return {"es": es, "en": en}


def layer(year):
    return {
        "id": f"prueba_{year}",
        "title": both(f"Imagen de prueba, {year}", f"Test image, {year}"),
        "description": both("Números inventados.", "Made-up numbers."),
        "method": both("Una rampa de oeste a este.", "A slope from west to east."),
        "review": both("¿Se ve el hueco sin datos?", "Does the hole without data show?"),
        "group": "ambiente",
        "stage": "prueba",
        "sources": ["ninguna"],
        "input": "ninguno",
        "level": "pixel",
        "public": False,
        "fields": ["valor"],
        "field_types": {"valor": "number"},
        "style": {
            "field": "valor",
            "kind": "sequential",
            "breaks": [-0.4, 0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6],
            "breaks_method": "equal",
        },
        "unit": both("índice", "index"),
        "geometry": "raster",
        "encoding": {"scale": SCALE, "offset": OFFSET, "pixel_metres": 30},
        "series": {"id": "prueba", "title": both("Imagen de prueba", "Test image")},
        "parameter": {"label": both("Año", "Year"), "value": year},
        "period": {"start": year, "end": year},
        "minzoom": MIN_ZOOM,
        "maxzoom": MAX_ZOOM,
        "file": f"prueba_{year}.pmtiles",
        "bounds": [WEST, SOUTH, EAST, NORTH],
        "vigencia": {"ninguna": None},
        "attribution": "Datos inventados para probar el atlas",
    }


if __name__ == "__main__":
    folder = Path(sys.argv[1])
    folder.mkdir(parents=True, exist_ok=True)
    for year in YEARS:
        write(folder / f"prueba_{year}.pmtiles", year)
    (folder / "etapas.json").write_text(
        json.dumps(
            {
                "schema_version": "1.1",
                "producer": "bogota-satellite",
                "created": "2026-12-26T00:00:00Z",
                "commit": "0000000",
                "layers": [layer(y) for y in YEARS],
            },
            ensure_ascii=False,
            indent=2,
        )
    )
