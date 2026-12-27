# ADR-0016: Streets like this one, topics that fold, and a local preview

- **Status:** Proposed
- **Date:** 2026-12-27
- **Plan reference:** extends [ADR-0012](0012-questions-first.md) and [ADR-0014](0014-private-producers.md); contract notes items 17 to 19

## Context

The atlas grew from 9 public layers to 55, from nine producers. The list of questions no longer fits a screen, the files together pass the 800 MB budget, and most layers are not released. Greg asked for a way to find streets similar to one they know, and needs to see the whole before anything goes live.

## Decision

- **Similar streets** takes the place of the questions while it is open. The browser compares the picked street with all others, from files of about 3 MB that `bogota-insights` writes to `data/similar/`. The atlas shows the button only when a build has those files. `src/similar/match.ts` and `read.ts` are copies; the originals and their tests live in `bogota-insights`.
- Matches are examples, not a ranking, so they carry no numbers. Each says what is alike, what differs and what is unknown.
- Starting weights come from the file. Estrato starts at zero, with its note beside it.
- **Topics fold.** Only the topic of the map on screen starts open.
- **Layers may share one file**, so the lines of a street are stored once.
- **The preview** (`npm run preview:build`, then `preview.command`) builds the site with every producer's public layers under the same checks as a release. It lives in `build/preview/`, which git ignores and the deploy never reads. Its channel, `preview`, lists layers without `?etapas=1`.

## Alternatives

- **Comparing on a server.** Needs one to run and pay for; the search takes about 20 ms in the browser.
- **Publishing a ready list of matches per street.** Fixes the weights, which are the reader's choice.
- **A second page for similar streets.** Loses the map and the street already picked.

## Consequences

- Not timed on a real phone yet.
- Nobody who knows the streets has judged the matches; the screen says so.
- Until producers share files, the full set cannot be deployed.
- `scripts/make-preview.mjs` holds a short list of style requests that producers have not published yet. It must be empty before a release.
