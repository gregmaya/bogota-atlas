# ADR-0014: How layers from private repositories reach the site

- **Status:** Proposed. Nothing is set up yet.
- **Date:** 2026-12-26
- **Plan reference:** extends [ADR-0002](0002-tile-hosting.md) and [ADR-0006](0006-reading-etapas.md)

## Context

The build downloads each producer's release files without signing in. That works for public repositories. The newer producers are private, because their full tables stay private, so the build cannot read their releases.

## Decision

The owner copies the checked public layers into a **draft release of this repository**, one per producer version (`layers-bogota-pop-v0.1.0`), and pins the tag in `atlas.config.json`.

1. A script on the owner's computer runs `check-etapas --release`, takes only the files that `etapas.json` lists, and uploads them with the owner's own GitHub sign-in.
2. The deploy reads the draft with the temporary token GitHub gives each run. That token ends with the run, so there is no stored secret.
3. The deploy checks the files again before building.

A draft release is not listed to visitors, so the repository does not become a download page.

## Alternatives considered

- **A stored access token for each private repository.** Works without copying, but it is a long-lived secret that has to be renewed, and it can read the full tables.
- **Making the producers public.** Publishes the methods, and the full tables would have to be moved out first.
- **A normal public release here.** Simplest, already used for the base map. It offers the files as a list of downloads, which the atlas does not want to do.
- **Building on the owner's computer.** No reading problem, but the site would depend on one machine.

## Consequences

- The deploy job that reads the draft needs `contents: write`, because GitHub shows drafts only to those who can write. That permission stays in one small job that does nothing else.
- To be tested on a branch before it is accepted: that the temporary token can download files from a draft.
- Size so far, measured on local files: connectivity 295 MB with the base map, population 83 MB, land use 98 MB, slope 35 MB. Together about 510 MB of the 800 MB limit, which leaves about 290 MB for street form, transit and satellite.
