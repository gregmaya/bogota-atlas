# Notes for bogota-pop: what the atlas schema adds to ADR-0013

`schema/etapas.schema.json` mirrors `bogota-pop` ADR-0013 as amended on 2026-11-23. To write a schema, the atlas had to fill four gaps in the ADR. Each fill is a proposal until bogota-pop agrees. bogota-syntax follows ADR-0013 by reference, so the same applies there.

Draft issue for `gregmaya/bogota-pop`, for Greg to take there:

---

**Title:** ADR-0013: key names, geometry and levels for etapas.json · ADR-0013: nombres de claves, geometría y niveles para etapas.json

bogota-atlas now validates `etapas.json` against a JSON Schema (`schema/etapas.schema.json` in bogota-atlas). ADR-0013 lists what the pipeline adds to each layer but does not name the keys, and it leaves out two things the atlas needs to draw a layer. The atlas proposes the items below. All of them are additions, so none is a breaking change to the ADR. Item 5 was added on 2026-11-24, item 6 on 2026-11-26.

1. **Names of the generated keys.**
   - Top level: `schema_version` as `"MAJOR.MINOR"` (starting at `"1.0"`), `producer`, `created` (UTC, ISO 8601, e.g. `2026-11-23T21:20:00Z`), `commit` (short or full hash), `layers` (array).
   - Per layer: `file` (`<id>.pmtiles`), `field_types` (`{field: "string" | "number" | "boolean"}`, one entry per kept field), `bounds` (`[west, south, east, north]` in degrees), `vigencia` (`{source_id: "2018"}`, one entry per source, `null` while unknown), `attribution` (one string, as published, not translated).
2. **Internal layer name.** Write each PMTiles file with its internal layer named after the layer id (`ogr2ogr ... -nln <id>`). GDAL otherwise uses the input layer's name, which is `2018` for the interim MGN files. MapLibre needs this name to draw the layer.
3. **Geometry.** Add `geometry`: `polygon`, `line` or `point`. The atlas uses it to choose fill, line or circle without opening each file first.
4. **Levels.** Add `segmento` (street segment, for bogota-syntax) and `area` (any other polygon, e.g. the RENOBO pilot areas) to the `level` list.

5. **Class breaks.** Add an optional `style.breaks` to sequential layers: the values where each colour class starts, computed by the producer on the full data (the tiles only carry each field's min and max). bogota-syntax measures start with 12 quantiles. Without `breaks`, the atlas uses 5 even steps between min and max and says so in the legend.

6. **Series, parameter, subtitle** (added 2026-11-26). Three optional keys so one panel entry can hold several layers:
   - `series`: `{id, title: {es, en}}`. Layers with the same `series.id` are one entry, e.g. a measure at several radii. Same group, same title.
   - `parameter`: `{label: {es, en}, value, unit}`, required with `series`. What tells the members apart: `{label: {es: Radio, en: Radius}, value: 800, unit: m}`. Values unique within a series.
   - `subtitle`: `{es, en}`, a short line under the title, e.g. `{es: Red v2, en: Network v2}`. It replaces suffixes like "(red v2)" in titles.

   Layers without them still work as single entries. `title` stays required: it names one layer on its own (information panel, legend).

7. **Muted context and how breaks were made** (added 2026-12-01). Two optional keys inside `style`:
   - `muted`: `{field, value, label: {es, en}}`. Features where `field` equals `value` are context, not data: the atlas draws them light grey (`#CCCCCC`), thinner, under the coloured features, and leaves them out of the colour classes. `label` names them in the legend, e.g. `{es: "Fuera del perímetro urbano (contexto)", en: "Outside the urban perimeter (context)"}`. `field` must be in `fields` and be a boolean, string or number field; `value` has the same type.
   - `breaks_method`: `quantile`, `log` or `equal`, only with `breaks`. The legend turns it into a short note ("cuantiles", "escala logarítmica", "pasos iguales") from the atlas's own dictionaries, so no free text is needed.

   Both are generic: any producer can mark context features or say how its breaks were made. Without them the atlas works as now.

The atlas also checks, outside the schema, that `style.field` is in `fields`, that `field_types` covers exactly `fields`, that `vigencia` covers exactly `sources`, that ids are unique in a file and that `minzoom` ≤ `maxzoom`.

A worked example is the atlas fixture: `tests/fixtures/bogota-pop/etapas.json` and `tests/fixtures/bogota-syntax/etapas.json` in bogota-atlas.

---

## Contract 1.1: the street card and new topics (proposed 2026-12-26)

Optional keys, already accepted by `schema/etapas.schema.json` here and still to be agreed in bogota-pop. Older files stay valid.

8. **Everyday words.** `plain`: `title`, `about` (what a high value means), `caution` (what it is not) and `parameter` (what the radius or year means), each with `es` and `en`. `headline` is `"position"` when the number means nothing on its own, else `"value"`.
9. **How sure we are.** `status` is `measured`, `modelled`, `estimated` or `scenario`. `range` names the fields with the likely low and high value: `{"low": "pop_p10", "high": "pop_p90"}`; both must be in `fields`. Add `"kind": "possible"` when they are only the limits the data allows (a corner lot could count for either street). The card then says "puede ir de … a …" and not "probablemente".
10. **Distribution.** `distribution.percentiles` lists evenly spaced percentiles from minimum to maximum (21 values = every 5 %), over the coloured features only. The card uses it for "higher than 85 % of the streets".
11. **Years.** `period`: `{"start": 2018, "end": 2025}`; leave `end` out for one year. Several years of one measure are one `series` whose `parameter` is the year.
12. **Network.** `network_version` (e.g. `"v3"`) says which network the `segment_id` belongs to. Street layers must keep `segment_id` in `fields`.

`group` also accepts `terreno`, `ambiente`, `usos`, `forma_urbana`, `transporte` and `analisis`.

13. **Category names.** `style.labels` gives the words for each value, in legend order: `{"vivienda": {"es": "Vivienda", "en": "Homes"}}`. At most seven: the map has seven colours that can be told apart, and any further value turns grey. Join small ones as "Otros".
14. **Images** (ADR-0013). `geometry: "raster"`, `level: "pixel"`, one entry in `fields`, and `encoding`.

    | Rule | Value |
    | --- | --- |
    | Tiles | 256 px, Web Mercator, in PMTiles; lossless WebP or PNG, no transparency |
    | Pixel | `raw = red × 256 + green`, blue 0; raw 0 is no data |
    | Measure | `value = offset + scale × raw`, both in `encoding`; also `pixel_metres` |
    | Closest zoom (`maxzoom`) | 14 for 10 m pixels, 13 for 30 m, 11 for 100 m |
    | Farther zooms | mean of the pixels with data; for categories, the most common one |
    | Colour | `style.breaks`, the same in every year of a series, or `style.labels` |
    | Also needed | `distribution`, so the card can say "greener than 80 % of the squares" |

    `scripts/example-raster.py` writes a valid file and can be copied.

15. **A second assumption** (ADR-0015). `versus` names another number field that holds the same measure under another assumption, and words for both: `{"field": "sin_subidas", "own": {"es": "Con las subidas reales", …}, "label": {"es": "Si la ciudad fuera plana", …}}`. The atlas offers it as the first comparison, in the same colours, and the card states both values. It needs `style.breaks` and is never a question of its own. For years or radii use `series`.
16. **Remarks for some places** (ADR-0015). `notes` is a list of `{"field", "label", "mark"}`. Where the boolean `field` is true, the card shows `label`. With `"mark": true` (lines only) the map also draws a pale core along those lines and the legend explains it. Use it for doubtful results and for places with something missing. Write real booleans: as text, "True" is ignored.
17. **One file for several layers** (ADR-0016). Layers may name the same `file`. Each then gives `source_layer`, the name of the tile layer inside it, and its own `style.field`. Street lines are stored once however many measures or years they carry. Use it for every table of streets: the eight producers together take about 870 MB as separate files, more than the 800 MB the site may hold.
18. **Scales with a meaning of their own** (ADR-0016). `style.middle` is the value between two sides, such as 0 for cooler and hotter than usual: cold colours below, warm from it up. `"ramp": "harm"` is for measures where more is worse, such as dirty air. Whole-number breaks that match the lowest and highest value (estrato, 1 to 6) are read as a rating: the legend lists each number, and the card does not rank the place among others. A unit whose English text is `year` is written without separator (1997).
19. **The area studied.** `style.muted` on the field `urbano` means the street lies outside the area studied, and the card says so. Muting by any other field only turns the street grey and shows its label.

**Years.** One layer per year, item 11. Use the same area, months, method and breaks every year, and correct for the change of sensor before comparing; otherwise the slider shows the satellite and not the city. Three to five years are enough for the public map. For streets, publish the same years as a `segmento` series; it is the one people will read most.

**Voice.** Titles are questions. Spanish speaks to the reader as "tú" ("Mira también la densidad"), like the rest of the atlas. Two layers should not ask the same question.

**Sources.** Each id in `sources` needs an entry in the atlas's `src/content/sources.json` with the official page. Without one the atlas shows `attribution` as plain text.

**Publish only what the map and the card use.** Anyone with the skill can read the files a public map loads, with or without a download button. Leave out intermediate columns, unrounded values and anything per plot. Full tables stay in the producer's private outputs.

**Not possible yet:** a two-sided colour scale for gain and loss between two years.

## Smaller points to mention there

- ADR-0013 is still marked **Proposed** in bogota-pop. The atlas builds on it as if accepted.
- The local `../bogota-pop` checkout was on `phase1/ingest-mgn` on 2026-11-23, which doesn't have the amendment. The atlas read the merged ADR from GitHub instead.
- `bogota-syntax/config/sources.yaml` has no `vigencia` per source. The fixture uses `null` for those, and the atlas will say "not recorded" rather than guess.

# Notes for bogota-syntax: dev-2026-11-26

The first real release the atlas reads. Its `etapas.json` already follows items 1–5 above and passes `npm run check-etapas -- --release`. Local and release copies are identical.

Draft issue for `gregmaya/bogota-syntax`, for Greg to take there:

---

**Title:** dev-2026-11-26 feedback: low-zoom tiles, panel structure · Comentarios sobre dev-2026-11-26: teselas de zoom bajo, estructura del panel

**1. Lines snap to a coarse grid at zoom 11–12.** GDAL warned that some tiles went over its 500 KB limit. It does not drop such a tile: it rewrites it on a coarser coordinate grid until it fits. Measured in `centralidad_armonica_800_v2.pmtiles`:

| Tile | Size (uncompressed) | Grid | One grid step |
| --- | --- | --- | --- |
| z11 602/997 | 943 KB | 128 | 153 m |
| z11 602/998 | 949 KB | 256 | 76 m |
| z11 601/997 (neighbour) | 548 KB | 4096 | 5 m |
| z12 1204/1995 | 904 KB | 128 | 76 m |

A block in Bogotá is 80–100 m across, so on a 76–153 m grid corners snap to the nearest grid point: diagonals turn into staircases, short segments collapse to a point and are dropped, and a coarse tile sits next to a clean one with a visible seam. From zoom 13 every tile keeps the full grid.

The heavy tiles hold 15–16k segments each, and much of their weight is attributes: every segment carries `segment_id` (12 characters) and `boundary_dist_m` at every zoom. Options:

- Raise the limit so no tile is coarsened: `-dsco MAX_SIZE=1500000`. The heaviest tiles are about 950 KB uncompressed, about 450 KB to download.
- Or keep fewer fields at zoom 11–12 so tiles fit under 500 KB.

Check afterwards that every zoom 11–12 tile keeps extent 4096 (the atlas has a small script for it).

**2. Drop `red_vial_v2` from `etapas.json`.** The atlas will not show it; publish it again later if it becomes useful.

**3. Add `series`, `parameter` and `subtitle`** (item 6 above). The atlas then shows one button per measure (Intermediación, Cercanía armónica) and a radius slider under them (800 m, 2 km, 5 km). Titles drop "(red v2)"; the version goes in `subtitle` as just `v2`, shown once under the group heading, which the atlas now calls "Red espacial / Spatial network". For example, `intermediacion_800_v2` gets:

```json
"series": {"id": "intermediacion", "title": {"es": "Intermediación angular", "en": "Angular betweenness"}},
"parameter": {"label": {"es": "Radio", "en": "Radius"}, "value": 800, "unit": "m"},
"subtitle": {"es": "v2", "en": "v2"}
```

---

# Notes for bogota-syntax: v1.0.0

The atlas pinned v1.0.0 as the first public release (2026-12-01). It passes `npm run check-etapas -- --release`; 8 layers, 250 MB. The items below were asked for v1.1.0.

**Done in v1.1.0** (published 2026-12-01, tag at `882718f`): all four items, with the keys exactly as proposed. The atlas pins v1.1.0; its schema accepts `muted` and `breaks_method` (item 7, still to be agreed in bogota-pop).

Draft issue for `gregmaya/bogota-syntax`, for Greg to take there:

---

**Title:** v1.1.0 for the atlas: muted context, break method, urban perimeter · v1.1.0 para el atlas: contexto atenuado, método de cortes, perímetro urbano

**1. Mark the segments outside the urban perimeter as context.** Add item 7's `style.muted` to all 8 layers:

```json
"muted": {"field": "urbano", "value": false,
          "label": {"es": "Fuera del perímetro urbano (contexto)", "en": "Outside the urban perimeter (context)"}}
```

The atlas then draws those segments grey and thinner, for closeness and betweenness alike.

**2. Closeness outside the perimeter is published as 0.** In `centrality_city_v3.parquet`, every one of the 22,007 segments with `urbano = false` has `cc_harmonic_*_ang = 0.0` (quartiles and 90th percentile all 0). A segment with neighbours within the radius can't have zero harmonic closeness, so this reads as "not computed" written as 0. The map currently shows those segments in the lowest class (dark blue) as if they were the least central streets. With `muted` they turn grey, but the value is still wrong in the tiles and in the inspect panel. Write `null` where closeness is not computed. Betweenness outside the perimeter has real values (median 90 at 800 m), so it stays as is.

**3. Say how the breaks were made.** Add item 7's `breaks_method`: `"log"` for `intermediacion_*`, `"quantile"` for `centralidad_armonica_*`.

**4. Publish the urban perimeter as a context layer.** A new layer cut from `sdp_perimetro_urbano`:

```json
"id": "perimetro_urbano", "group": "context", "geometry": "polygon",
"style": {"field": "<an id field>", "kind": "outline"},
"title": {"es": "Perímetro urbano de Bogotá", "en": "Bogotá urban perimeter"}
```

It shows as a toggle under "Contexto" in the layer panel and as a line in the legend. Add `"dash": true` if you want it dashed.

---
