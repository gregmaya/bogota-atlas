# 0020. One lot rule, a second estrato value and less certain streets

- Status: Proposed
- Date: 2026-12-27

## Context

The producers linked lots to streets in three slightly different ways. They now share one rule, described in `bogota-landuse` ADR-0007: a lot counts on the streets it faces, and in a gated estate or campus the buildings that look out on each street decide. Two results of that work need a place in the atlas:

- `estrato_alrededor`, the average estrato of the blocks within 50 m of the street, weighted by their area (`bogota-socioeconomic` ADR-0004).
- `borde_de_conjunto`, true on 4,393 streets that run along an estate where no building looks out on them. Their values are less certain, and some come out empty.

## Decision

- The map keeps the majority estrato. The street card adds the average as a second line, labelled as our own calculation and not an official estrato. It also shows where the majority is missing. Content declares it as `beside` in `src/content/remarks.json`: another field of the same tile file. It is not `versus`, which would offer the two as versions of one measure.
- Streets with `borde_de_conjunto` get a pale core on the main use, mix of uses and shop front maps, and a remark on the card. The remark also shows on an empty street, because it says why the emptiness is in doubt. An empty street is still drawn as missing.
- The land use tiles do not hold `borde_de_conjunto` yet. The preview joins it from a CSV exported from the producer's table (`BOGOTA_LANDUSE_ALSO_FIELD`, see `.env.local.example`).

## Consequences

- Before the atlas is published, `bogota-landuse` has to include `borde_de_conjunto` in its tiles. Only then can the pinned release show the mark.
- A remark on a field that a file does not have is left out, so older releases keep working.
