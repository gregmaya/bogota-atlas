# ADR-0012: Questions first, two sections, a comparison slider

- **Status:** Proposed
- **Date:** 2026-12-26
- **Plan reference:** panels and URL state in [docs/plan.md](../plan.md); extends [ADR-0011](0011-street-card.md)

## Context

With five producers the atlas has more than twenty layers. A list of layer names asks the reader to know the terms first. The street card (ADR-0011) already answers in everyday words, but only after a street is picked, and only for layers of streets. Blocks and planning zones had no answer at all.

## Decision

- The left panel lists every layer as a question. Opening a question puts its layer on the map. After a place is picked, each question shows its answer there: from the nearest street, joined by `segment_id`, or from the block, zone or image pixel that contains the point.
- Questions sit in two sections: **Datos** (what is there) and **Hallazgos** (what it means). The section comes from the layer's `group`: `analisis` is a finding, everything else is data. A section with no published layer does not appear.
- The right panel only says how to show the map: radius or year, comparison, context, names, language and link.
- Comparison draws a second map over the first, cut at a divider that moves by pointer, touch or arrow keys. Both maps move together. It starts with the far end of the same series (last year, widest radius).
- The address holds the layer, comparison, place, language and view, so sharing means copying the address.
- No download button and no export. Every layer names its sources with a link to the official page (`src/content/sources.json`).

## Alternatives considered

- **Keep the layer list and add a start page.** Two ways to reach the same map, and the list stays hard to read.
- **Two maps side by side.** Halves the space on a phone, and the eye has to match places.
- **A list of curated findings written in the atlas.** They would not follow the data when a producer publishes a new version.

## Consequences

- A new layer appears as a question with no atlas code. Without `plain` it shows its technical title.
- Two layers that ask the same question are told apart by their technical title, which is weak. Producers should publish one, or one series.
- Comparing doubles the tiles loaded. The second map exists only while comparing.
- The files a public map loads can be read by anyone with the skill to do so, with or without a button. So they hold only what the map and the answers use, and never single plots. The schema refuses public layers of the levels `lote` and `construccion`, and a release refuses private ones.
