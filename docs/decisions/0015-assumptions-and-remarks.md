# ADR-0015: Two assumptions in one file, and remarks on doubtful streets

- **Status:** Accepted
- **Date:** 2026-12-27
- **Plan reference:** extends [ADR-0012](0012-questions-first.md); contract notes items 15 and 16

## Context

The ten-minute walk map compares each street with real hills and with a flat city. About 12 % of its streets depend on lines so steep that they may not exist. The atlas had no way to show either without code for that one map, which hard rule 1 forbids.

## Decision

- A layer may name a second field with the same measure under another assumption (`versus`). The atlas treats it as a second view of the same file: same colours, first choice in the comparison, never a question of its own. The card states both values.
- A layer may list remarks (`notes`) that apply where a boolean field is true. The card shows them. A marked one also leaves a pale core along the line, and the legend says what it means.

## Alternatives

- **A second layer for the flat city.** Doubles the download and lists a question nobody would ask.
- **Fading doubtful streets, or dashing them.** Faded colours read as lower values, and dashes already mean no data.
- **Hiding them.** Most are in the steep neighbourhoods the map is about.

## Consequences

- A street says that its result is doubtful, not by how much. That stays in the producer's documentation.
- The range and the standing among streets describe the first assumption only, so the second shows neither.
