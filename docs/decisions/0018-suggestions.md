# ADR-0018: Suggestions by GitHub or email

- **Status:** Accepted
- **Date:** 2026-12-27
- **Plan reference:** Greg's review of the preview, 2026-12-27

## Context

Greg wants visitors to help improve the atlas, and to pick the suggestions up on GitHub. The site is static, with no server and no secret it could keep. Not everybody has a GitHub account.

## Decision

One form, in the top bar, on the homepage and in Hallazgos. It opens either a GitHub issue or an email, already filled in with the text and a link to the map on screen. The visitor sends it.

The address is Greg's, given for this. It is put together only when somebody asks for it, so it never appears whole in the page or its code.

## Alternatives considered

- **Send from the page** — needs a server or a token in public code.
- **GitHub Discussions** — off in the repository, and one more place to look.
- **A form service** — gives visitors' words to a third company.

## Consequences

- Issues are public and signed; the form says so. Email is private.
- Splitting the address slows simple robots. It does not stop a determined one.
- In a private preview the map link is left out, because it only works on that computer.
