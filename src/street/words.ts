// Sentences and numbers of the street card, kept apart from the drawing so they can be tested.
import type { EtapasLayer } from '../etapas/types.ts'
import { t } from '../i18n/t.ts'
import type { Lang } from '../map/basemap.ts'
import type { Position } from './position.ts'

const LOCALE: Record<Lang, string> = { es: 'es-CO', en: 'en-GB' }

/** Up to three significant digits below 100, whole numbers above. */
export function formatNumber(lang: Lang, value: number): string {
  const options =
    Math.abs(value) >= 100 ? { maximumFractionDigits: 0 } : { maximumSignificantDigits: 3 }
  return new Intl.NumberFormat(LOCALE[lang], options).format(value)
}

/** Rounded down, so "higher than" never overstates; the tiny term undoes float error. */
const percent = (share: number) => Math.floor(share * 100 + 1e-9)

/** Where the street stands, in one sentence that claims no more than the data does. */
export function positionSentence(lang: Lang, position: Position): string {
  if (position.kind === 'class') {
    return t(lang, 'street.class', { i: position.index, n: position.count })
  }
  const { share, step } = position
  // The ends round up, for the same reason.
  const end = Math.ceil(step * 100 - 1e-9)
  if (share < step / 2) return t(lang, 'street.lowest', { n: end })
  if (share > 1 - 1.5 * step) return t(lang, 'street.highest', { n: end })
  return t(lang, 'street.above', { n: percent(share) })
}

/** The same, short enough for the end of a bar. */
export function positionLabel(lang: Lang, position: Position): string {
  if (position.kind === 'class') return `${position.index}/${position.count}`
  const sign = lang === 'es' ? ' %' : '%'
  const { share, step } = position
  // "> 0 %" would say nothing, so the lowest group shows its size instead.
  return share < step / 2
    ? `< ${Math.ceil(step * 100 - 1e-9)}${sign}`
    : `> ${percent(share)}${sign}`
}

/** "2018" or "2018–2025". */
export function periodLabel(period: EtapasLayer['period']): string | null {
  if (!period) return null
  return period.end !== undefined && period.end !== period.start
    ? `${period.start}–${period.end}`
    : String(period.start)
}
