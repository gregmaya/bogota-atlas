# ADR-0017: A homepage, and two parts: data and insights

- **Status:** Proposed
- **Date:** 2026-12-27
- **Plan reference:** Greg's review of the preview, 2026-12-27; replaces the question-first list of ADR-0012

## Context

The atlas opened on a map with a list of questions. Greg asked for an entrance that says what it is for, offers the language first, cites the sources, and separates official data from what the atlas makes of it. Questions suit combined results, not plain data.

## Decision

The site opens on a homepage. The map has two parts. **Datos** shows each dataset as published, under its technical name, beside the same data on street segments. **Hallazgos** keeps the questions and says what each combines.

Which layers belong together, and how each gets to the streets, is content: `src/content/parts.json`, keyed by layer id. A layer that no dataset names still appears as its own. The part and the page live in the address (`?part=`), without a router.

Originals come from a new producer, `bogota-sources`, which only converts official files to tiles.

## Alternatives considered

- **Keep one list with two headings** — the difference between data and result stayed easy to miss.
- **A field in the producers' files** — the pairing crosses producers, so no single one can state it.

## Consequences

- Sixteen original layers add 59 MB. To fit under 800 MB, layers of one producer that share the street network are packed into one file at build time (`pack` in `atlas.config.json`). Values were compared before and after: none changed. Producers should publish them combined before this goes live.
- Lots, single buildings, registered businesses and pavement outlines are not drawn as published: the first three are at lot level or lack a licence, and the last takes 60 MB. The page says so.
- Data can be faded or hidden at any time. This reverses "no opacity control" in the style guide.
