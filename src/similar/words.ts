// How alike two streets are, in words. Limits from bogota-insights, docs/similar/README.md:
// two random streets are typically 0.39 apart.
import type { Key } from '../i18n/t.ts'

export function likeness(distance: number): Key {
  if (distance <= 0.12) return 'similar.very'
  return distance <= 0.18 ? 'similar.quite' : 'similar.loose'
}

/** Inside a sentence: "Ancho de la calle" becomes "ancho de la calle". */
export const inSentence = (text: string) => text.charAt(0).toLowerCase() + text.slice(1)
