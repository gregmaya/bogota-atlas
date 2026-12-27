# ADR-0011: Street card, joined by segment and in everyday words

- **Status:** Accepted
- **Date:** 2026-12-26
- **Plan reference:** the inspect panel in [docs/plan.md](../plan.md)

## Context

The atlas will show several topics about the same streets: connectivity, people, slope, shops, street form, transit. A reader needs to pick a street and understand it without knowing the terms or the layers. Each topic comes from its own repository with its own releases, and the atlas may not hold code for one particular layer.

## Decision

Picking a street opens one card built from every published layer with `level: segmento`, joined by `segment_id`. The atlas reads the values from the PMTiles files it already serves. The words come from the producer's new optional `plain` key; `src/content/plain.json` holds them for releases made before that key existed, and the producer's own text always wins.

The link keeps the picked point (`?at=lon,lat`), not the segment code.

## Alternatives considered

- **Only the layer on screen.** Simple, but the reader would have to switch layers and remember numbers. The value of the atlas is seeing the topics together.
- **A separate table with all values per street.** One more file to build and keep in step, and a ready-made download of the whole dataset.
- **The segment code in the link.** Codes change with each network version, so old links would break.
- **Everyday words in the interface files.** They describe data, so they belong with the data. The content file is a bridge, not the final place.

## Consequences

- A new street layer appears in the card without atlas code, if it follows contract items 8–12.
- Layers built on another network version are left out of the card instead of being joined wrongly.
- Picking a street reads one tile per layer. The number of layers with several radii should stay moderate.
- The street name comes from the base map (OpenStreetMap) and shows only when a named road lies within 12 m and runs in the same direction. Some streets stay unnamed.
- Betweenness uses logarithmic breaks, so the card can only say "level 7 of 12". bogota-syntax should publish `distribution`.
- `src/content/plain.json` can be deleted once bogota-syntax publishes `plain`.
