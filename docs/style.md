# Style

The atlas should feel robust, trustworthy, technically thorough and serious. In practice that means a calm basemap, square panels floating over the map, two typefaces with clear jobs, and data colours kept apart from interface colours. The reference is the Blue Lagoon website: a DIN-style sans, charcoal text instead of black, square corners and soft wide shadows. Panels are neutral grey (changed from a pale blue-grey on 2026-11-26), so the only colour on screen is data or the selection yellow.

## Colour

| Token | Value | Use |
| --- | --- | --- |
| `--ink` | `#454647` | Body text, icons, the outlines in Context |
| `--ink-muted` | `#454647` at 70% | Secondary text, field names, axis labels |
| `--paper` | `#FFFFFF` | Inputs, inspect values, page background outside the map |
| `--panel` | `#F2F2F2` at 85% opacity | Floating panels |
| `--line` | `#D2D2D2` | Panel borders (1 px), dividers, unselected buttons |
| `--accent` | `#FFCC00` | Selected feature, active layer marker, swipe divider. Nothing else |

Rules:

- Pure black is never used.
- Yellow is reserved for "this is what you picked". It never fills an area larger than a marker or a line.
- Data ramps stay clear of the yellow, and the interface stays grey, so interface colour never reads as data.
- Focus rings are 2 px `--ink`: `--line` is too light to show focus.

### Data ramps

Ramps belong to the group, not the layer (`bogota-pop` ADR-0013). Values are proposals, to be checked for colour-blind separation and contrast on the basemap with the dataviz skill's validator in Phase 1.

| Group | Kind | Ramp |
| --- | --- | --- |
| `poblacion` | sequential | Pale peach to oxblood (`#DBAD9D` → `#7A1F1F`; light end raised from `#FDE5D2` to clear 2:1 on white), 5–7 classes |
| `red_vial` | sequential | Spectral, cold (low) to warm (high), 12 quantile classes from the producer's breaks; lightness capped so every class clears 2:1 on white; line width grows with zoom (see Line width), higher values drawn on top. **Provisional** (2026-11-26): accepted for now, to review |
| `terreno`, `ambiente`, `usos`, `forma_urbana`, `transporte`, `analisis` | sequential | One hue each, light to dark (`src/etapas/ramps.ts`); a test keeps the light end at 2:1 or more on white. **Proposal** until each group has a real layer |
| any | categorical | A fixed set of 8 muted hues without yellow; more categories fall back to `--ink-muted` |
| `context` | outline | `--ink`, 1.25 px; `dash: true` uses a 2 px dash and 2 px gap |

Line width: data lines (`geometry: line`, sequential or categorical) grow with zoom on an exponential curve (base 1.6): 0.65 px at zoom 11, 1.75 px at 14, 4.2 px at 16. At city scale the dense street network stays readable; up close it doesn't look sparse. Missing-data lines use the same width. Outlines in `context` keep their fixed 1.25 px. Muted context (`style.muted`) is `#CCCCCC` at 0.6 of that width, drawn under the data.

No data: hatched in `--ink-muted` at low opacity, never left blank and never shown as zero. The main case so far is blocks with dwellings but 0 persons in the census, which have no explanation yet. Showing them openly is part of being trustworthy. (`DATO_ANM` is not an anonymisation flag: it names the level a block's data is published at, and it is `MANZANA` for every Bogotá block.)

## Type

| Face | Use | Weights |
| --- | --- | --- |
| Barlow | All interface text: titles, panels, buttons, legends | 400, 500, 600 |
| IBM Plex Mono | Numbers, units, field names (`TP27_PERSO`), codes, release tags, coordinates | 400, 500 |

- Both are self-hosted from `@fontsource` (SIL Open Font Licence), with no third-party font requests.
- Numbers use tabular figures and right-alignment in tables.
- Scale (px): 13 / 15 / 18 / 24 / 32. Body text is 15. Panel titles are 18 at weight 600. The site title is 24.
- Sentence case everywhere. Uppercase only for very short labels such as group headers, at 12 px with letter-spacing of 0.06em.

## Panels

- Square corners (radius 0).
- Background `--panel` with `backdrop-filter: blur(12px)`. Without blur support it falls back to the same colour at 95% opacity.
- Border 1 px `--line`; shadow `0 8px 24px rgba(0, 0, 0, 0.10)`.
- Inner padding 16 px, gap 12 px; panels sit 16 px from the viewport edge.
- Panels never cover more than about a third of the map width on desktop.

## Layout

Desktop (≥ 1024 px):

| Position | Contents |
| --- | --- |
| Left | Street card: a short invitation until a street is picked, then what is known about it (see Street card) |
| Top right | Layer panel, grouped: Población, Red vial, Contexto. An `ES \| EN` switch beside the panel title; the release tag (e.g. `v1.1.0`, Plex Mono) under each group heading. One data layer at a time (a metric with several radii is one entry, radius chosen below it); Contexto outlines are overlays. A map-labels switch at the bottom; no opacity control, data is drawn fully opaque |
| Right, bottom | Legend for visible layers: title only, class bar labelled "menor → mayor", how the breaks were made, muted-context and no-data swatches, Context outlines. The layer panel scrolls if both don't fit |
| Bottom left | Scale bar |
| Bottom right | "© OpenStreetMap · Fuentes ▸": the OSM credit stays visible (ODbL); the click opens the basemap and visible layers' `attribution`, once each. No zoom buttons: scroll, pinch and double-click zoom |

Phone (< 768 px): the map takes the full screen. The layer panel runs across the top, folded to its header; "Cambiar capa" opens it. The legend shows its title and scale only until the panel opens. The street card is a bottom sheet of at most half the screen, above the scale and the OpenStreetMap credit. If it would cover the picked street, the map moves. Touch targets are at least 40 px high.

## Street card

One card answers "what does this street mean?" from every published street layer (ADR-0011). See it on a [desktop](images/street-card-desktop-es.jpg) and a [phone](images/street-card-phone-en.jpg).

- Everyday words first, technical words under "Cómo se calcula": technical name, field, value, release and method.
- One block per measure: title, status (measured, calculated, estimated, scenario) and years when published, one sentence with the street's standing, a bar per radius or year, what a high value means, and what the measure is not.
- A bar uses the colour the street has on the map; its length is the street's standing. Pressing a bar shows that layer on the map.
- Never claim more than the data says: "supera al menos al 58 % de las calles" only with quantile breaks or a published distribution; otherwise "nivel 7 de 12". Shares round down.
- Missing is "Sin dato (no es cero)". Streets drawn as context get a value but no standing.
- Keyboard: Enter on the focused map picks the street under the crosshair, Escape closes the card and returns to the map.

## Map

- Basemap: Protomaps white flavour (ADR-0010), so it sits behind the data. Order: base without labels, data, Context, then labels in the active language (ADR-0007).
- Labels keep a halo in `--paper` so they stay readable over dark classes.
- The picked street is outlined in `--accent` with an `--ink` edge, under the data, so its own colour stays visible.

## Trust details

Every layer shows, in the information panel:

- the producer and release tag (Plex Mono)
- the vigencia of each source
- the licence and attribution
- the commit it was built from

Known biases are stated beside the layer they affect. Examples: blocks with dwellings but 0 persons, unexplained; the street network stopping at the city limit (`boundary_dist_m`); Etapas layers marked as work in progress.

## Motion

Panel open and close, 150 ms ease-out; map transitions use MapLibre defaults. Everything static under `prefers-reduced-motion`.
