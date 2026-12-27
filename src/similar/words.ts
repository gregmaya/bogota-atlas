// How alike two streets are, and what their measures say, in words.
import { type Key, t } from '../i18n/t.ts'
import type { Lang } from '../map/basemap.ts'
import { LOCALE } from '../street/words.ts'
import type { SimilarFeature } from './load.ts'
import { type Streets, valueOf } from './match.ts'

/** From the likeness shown, 0 to 100. Limits from bogota-insights, docs/similar/README.md. */
export function likeness(score: number): Key {
  if (score >= 70) return 'similar.very'
  return score >= 55 ? 'similar.quite' : 'similar.loose'
}

/** Smaller gaps in likeness than this mean nothing (same document, "Does it make sense?"). */
export const meaningless = (blocks: number) => (blocks > 1 ? 5 : 10)

/** Inside a sentence: "Ancho de la calle" becomes "ancho de la calle". */
export const inSentence = (text: string) => text.charAt(0).toLowerCase() + text.slice(1)

export function rounded(lang: Lang, value: number, step: number, useGrouping = true) {
  return new Intl.NumberFormat(LOCALE[lang], {
    maximumFractionDigits: step < 1 ? 1 : 0,
    useGrouping,
  }).format(Math.round(value / step) * step)
}

/** "12 m", "sin comercio", or the place among the streets when the value itself says little. */
export function written(
  lang: Lang,
  streets: Streets,
  { id, show, scale }: SimilarFeature,
  rows: number[],
  place: number,
): string {
  const feature = streets.features.find((f) => f.id === id)
  const found = show && scale && feature ? valueOf(streets, feature, scale, rows) : null
  if (!show || !found) {
    const n = Math.round(place * 100)
    return n < 1 ? t(lang, 'similar.lowest') : t(lang, 'similar.place', { n })
  }
  if (found.none && show.none) return show.none[lang]
  const unit = show[lang]
  // Without a unit it is a year or a category, which take no thousands separator.
  const text = rounded(lang, found.value * show.times, show.step, unit !== '')
  if (!unit) return text
  return `${text}${lang === 'en' && unit.startsWith('%') ? '' : '\u00a0'}${unit}`
}
