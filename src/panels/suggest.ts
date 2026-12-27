// A suggestion goes out as a GitHub issue or as a mail. The atlas has no server and holds no
// key: it opens GitHub's own form or the visitor's mail program, already filled in (ADR-0018).
import type { Key } from '../i18n/t.ts'

const REPO = 'https://github.com/gregmaya/bogota-atlas'
export const ISSUES = `${REPO}/issues`
export const KINDS = ['idea', 'error', 'data', 'street'] as const
export type Kind = (typeof KINDS)[number]

/** GitHub refuses very long addresses. */
const MAX_TEXT = 4000

interface Suggestion {
  kind: Kind
  text: string
  /** The address of the map the visitor is looking at, if any. */
  view: string | null
  words: (key: Key) => string
}

/** Title and text, the same for GitHub and for a mail. */
export function compose({ kind, text, view, words }: Suggestion) {
  const said = text.trim().slice(0, MAX_TEXT)
  const first = said.split('\n')[0].slice(0, 70)
  return {
    title: [words(`suggest.kind.${kind}`), first].filter(Boolean).join(': '),
    body: [said, view && `${words('suggest.view')}: ${view}`].filter(Boolean).join('\n\n'),
  }
}

export const issueUrl = (suggestion: Suggestion) =>
  `${ISSUES}/new?${new URLSearchParams(compose(suggestion))}`

/** A private preview runs on one computer, so only the part after the site is worth sending. */
export const viewAddress = ({ hostname, href, search, hash }: Location): string | null =>
  !search ? null : hostname === 'localhost' ? search + hash : href
