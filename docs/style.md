# Style

The atlas should feel modern, trustworthy and technically thorough. In practice that means a calm basemap, white rounded panels floating over the map, two typefaces with clear jobs, and data colours kept apart from interface colours. Changed on 2026-12-27, after Greg's review, from square grey panels.

## Colour

| Token | Value | Use |
| --- | --- | --- |
| `--ink` | `#1E2528` | Text, icons, main buttons, the outlines in Context |
| `--ink-muted` | `#1E2528` at 66% | Secondary text, axis labels |
| `--tone` | `#2B3B4B` | The interface's one colour: top bar, main buttons, chapter titles |
| `--tone-soft` | `#E8EDF1` | The open chapter, notes, the two-way switches |
| `--mist` | `#F1F4F6` | The homepage's background |
| `--paper` | `#FFFFFF` | Page, inputs, the open tab |
| `--panel` | white at 92% opacity | Floating panels |
| `--soft` | `#1E2528` at 5% | Quiet fill: chips, tabs, the open item |
| `--line` | `#DCE2E6` | Panel borders (1 px), dividers |
| `--accent` | `#FFCC00` | Selected feature, active layer marker, swipe divider, the window locked on your street, the street in the logo. Nothing else |

Rules:

- Pure black is never used.
- Yellow is reserved for "this is what you picked". It never fills an area larger than a marker or a line.
- Data ramps stay clear of the yellow. The interface has one colour, a dark blue-grey (Greg, 2026-12-27), and never uses it on the map, so it does not read as data.
- Surfaces fade softly: `--fade-dark` on the top bar, the homepage's opening and the main button; `--fade-light` at the top of the side panel. Never on the map, a legend, or behind small text on its lightest part. White on the lightest dark is above 4.5:1.
- Focus rings are 2 px `--ink`: `--line` is too light to show focus.

### Data ramps

Ramps belong to the group, not the layer (`bogota-pop` ADR-0013). Values are proposals, to be checked for colour-blind separation and contrast on the basemap with the dataviz skill's validator in Phase 1.

| Group | Kind | Ramp |
| --- | --- | --- |
| `red_vial` | sequential | Spectral, cold (low) to warm (high), 12 quantile classes from the producer's breaks; lightness capped so every class clears 2:1 on white; line width grows with zoom (see Line width), higher values drawn on top. **Provisional** (2026-11-26): accepted for now, to review |
| `poblacion`, `terreno`, `ambiente`, `usos`, `forma_urbana`, `transporte`, `analisis` | sequential | One ramp each, light to dark through a second hue (`src/etapas/ramps.ts`). None says good or bad; a test keeps the light end at 2:1 or more on white |
| any, with `ramp: "harm"` | sequential | Pale mauve to dark wine (`#CFA0B4` → `#6B1440`), for measures where more is worse. **Proposal** |
| any, with `middle` | sequential | Blue below the middle value (`#1F4E8C` → `#93B4D6`), red from it up (`#E0A48C` → `#8C1D18`). **Proposal** |
| any, with a published threshold | sequential | Teal on the better side (`#0B5F5C` → `#6FBDB3`), orange on the worse (`#EDA365` → `#8F2D0E`), palest at the value. Only with a source (ADR-0019) |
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

## Logo

Three stacked maps with one street picked out in `--accent` (Greg's choice, 2026-12-27). White on the top bar, `--tone` on light backgrounds. Drawn in `src/panels/TopBar.tsx`, `public/favicon.svg` and `public/apple-touch-icon.png` (the phone's home screen): change all three together.

## Panels

- Corners 12 px on panels, 8 px on buttons and fields.
- Background `--panel` with a 16 px blur; 97% opacity without blur support.
- Border 1 px `--line` and a soft wide shadow (`--panel-shadow`).
- Inner padding 16 px, gap 12 px; panels sit 16 px from the viewport edge.
- Panels never cover more than about a third of the map width on desktop ("Calles como esta" may take 440 px).

## Homepage

The way in (ADR-0017), in this order: language, what the atlas is for, the same place as published and on the streets, Datos, Hallazgos, sources, suggestions. Old links that name a layer or a place go straight to the map. The pictures come from the atlas's own maps: run `scripts/home-pictures.mjs` again when one of those layers changes.

## Layout

Desktop (≥ 1024 px):

| Position | Contents |
| --- | --- |
| Top bar | Home, Datos and Hallazgos, Sugerir, `ES \| EN` |
| Left | The list of the open part; each layer shows its value once a place is picked. "Buscar calles como esta" stays in the header, which does not scroll |
| Top right | Map panel: the data's strength first (on, off, opacity), then radius or year, comparison, Contexto outlines, map names, link to this view |
| Right, bottom | Legend for visible layers: title, class bar labelled "menor → mayor", or with the first and last break when the value itself is the headline, how the breaks were made, muted-context and no-data swatches, Context outlines |
| Bottom left | Scale bar |
| Bottom right | "© OpenStreetMap · Fuentes ▸": the OSM credit stays visible (ODbL); the click opens the sources of the visible layers, each linked to its official page. No zoom buttons |

Phone (< 768 px): the map takes the full screen and opens no farther than zoom 11, where street layers start. The map panel runs across the top, folded to the data's strength; "Opciones" opens the rest. The legend shows its title and scale only until the panel opens. The list is a bottom sheet of at most half the screen, folded to the title until opened or until a place is picked, above the scale and the OpenStreetMap credit. If it would cover the picked place, the map moves. Touch targets are at least 40 px high.

## Datos and Hallazgos

- **Datos** uses technical names, the field code and no questions. Each dataset lists the original, any step in between, and the street version with one sentence on how it got there. "Lado a lado" puts both on the map.
- **Hallazgos** asks questions. Each says which datasets it combines, linked, and how. Street types come first.

Both follow these rules (ADR-0011, ADR-0012):

- One question open at a time: it is the layer on the map. Closed questions show a short answer once a place is picked.
- Everyday words first, technical words under "Cómo se calcula": technical name, field, value, release, method and sources.
- An open question says what kind of place it describes (street, block, zone, image square), its status (measured, calculated, estimated, scenario) and years; then the answer, a bar per radius or year, what a high value means, and what the measure is not.
- A bar uses the colour the place has on the map; its length is the place's standing. Pressing a bar shows that layer on the map.
- Never claim more than the data says: "supera al menos al 58 % de las calles" only with quantile breaks or a published distribution; otherwise "nivel 7 de 12". Shares round down. "Probablemente entre" only for a likely range; "puede ir de … a …" for mere limits.
- Missing is "Sin dato (no es cero)". Streets drawn as context get a value but no standing.
- Keyboard: Enter on the focused map picks the place under the crosshair, Escape closes the answers and returns to the map.

Both lists have chapters, one open at a time; the open one follows the layer on the map. Opening a dataset puts it on the map, and a switch goes between Original, En calles and Lado a lado (ADR-0019).

## Similar streets

"Calles como esta" takes the place of the list, in a wider card (440 px).

- **Map.** The chosen street is `--accent` with an `--ink` edge, and the blocks that can still be added are pale yellow. Matches are `--ink` lines with a ringed dot, which grows on the one being looked at. Yellow always means "yours".
- **Chart.** One row a street, one square a topic, from dark (almost equal) to white (very different). Hatching means no data. Likeness is a number and a bar out of 100. Rows carry no rank, and the text says which gaps mean nothing.
- **Measures.** A row opens to each measure on the scale of the whole city: a yellow diamond for the chosen street, an ink dot for the match, with both values written below.
- **Locked window.** A small map with an `--accent` edge stays on the chosen street while the big map visits the others. Every match and the chosen street link to Google Street View, as a plain link that opens a new tab.
- **Topics.** Each says in one line what it measures (`src/content/topics.json`).
- What it cannot say stays in sight. The line on tailored searches is one small note at the end.
- On a phone the legend gives its place to the map while this is open.

## Compare

Two maps with a divider in `--accent` ([picture](images/compare-desktop-es.jpg)). Drag it, or focus it and use the arrow keys. Both sides are named beside the divider, and on a phone in the legend. Two members of one series with the same breaks share one legend. So do two assumptions of one measure (ADR-0015), and the legend then names each side. It works on phones too.

## Map

- The data never hides the place behind it. Areas and images start at 65% and lines and points at 85%; the reader can fade or hide them at any moment, on every map, and never goes above 95%.
- Basemap: Protomaps white flavour (ADR-0010), so it sits behind the data. Order: base without labels, data, Context, then labels in the active language (ADR-0007).
- Labels keep a halo in `--paper` so they stay readable over dark classes.
- The picked street is outlined in `--accent` with an `--ink` edge, under the data, so its own colour stays visible. On layers without streets, a dot marks the point.
- Places a measure walks to, such as schools, are drawn over it in `--ink` with a white edge. They have a checkbox and a line in the legend.
- Images are drawn pixel by pixel, without blending.
- A street with a marked remark, such as a doubtful result, keeps its colour at both edges and has a pale core. Never fade it: pale means low.

## Trust details

Every layer shows, in the information panel:

- the producer and release tag (Plex Mono)
- the vigencia of each source
- the licence and attribution
- the commit it was built from

Known biases are stated beside the layer they affect. Examples: blocks with dwellings but 0 persons, unexplained; the street network stopping at the city limit (`boundary_dist_m`); Etapas layers marked as work in progress.

## Motion

Panel open and close, 150 ms ease-out; map transitions use MapLibre defaults. Everything static under `prefers-reduced-motion`.
