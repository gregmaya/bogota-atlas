// Sentences and numbers of the street card, kept apart from the drawing so they can be tested.
import type { EtapasLayer } from '../etapas/types.ts'
import { type Key, t } from '../i18n/t.ts'
import type { Lang } from '../map/basemap.ts'
import type { Position } from './position.ts'

export const LOCALE: Record<Lang, string> = { es: 'es-CO', en: 'en-GB' }

/** Up to three significant digits below 100, whole numbers above. */
export function formatNumber(lang: Lang, value: number): string {
  const options =
    Math.abs(value) >= 100 ? { maximumFractionDigits: 0 } : { maximumSignificantDigits: 3 }
  return new Intl.NumberFormat(LOCALE[lang], options).format(value)
}

/** A layer's value: years have no thousands separator. */
export const formatValue = (lang: Lang, value: number, unit?: EtapasLayer['unit']) =>
  isYear(unit) ? String(Math.round(value)) : formatNumber(lang, value)

/** The unit after a value; a year needs none ("1997", not "1997 year"). */
export const unitText = (lang: Lang, unit?: EtapasLayer['unit']) =>
  unit && !isYear(unit) ? `${unit[lang].startsWith('%') ? '\u00a0' : ' '}${unit[lang]}` : ''

const isYear = (unit?: EtapasLayer['unit']) => unit?.en === 'year'

/** Rounded down, so "higher than" never overstates; the tiny term undoes float error. */
const percent = (share: number) => Math.floor(share * 100 + 1e-9)

/** What the values are compared among: streets, blocks or areas. */
export const unitsOf = (lang: Lang, level: EtapasLayer['level']) =>
  t(
    lang,
    level === 'segmento' || level === 'manzana' || level === 'pixel'
      ? `among.${level}`
      : 'among.other',
  )

/** The kind of place a layer describes, e.g. "Manzana". */
export const levelLabel = (lang: Lang, level: EtapasLayer['level']) => {
  const known: Record<string, Key> = {
    segmento: 'level.segmento',
    manzana: 'level.manzana',
    upz: 'level.upz',
    pixel: 'level.pixel',
  }
  return t(lang, known[level] ?? 'level.other')
}

/** Where the street stands, in one sentence that claims no more than the data does. */
export function positionSentence(
  lang: Lang,
  position: Position,
  level: EtapasLayer['level'],
): string {
  const units = unitsOf(lang, level)
  if (position.kind === 'class') {
    return t(lang, 'street.class', { i: position.index, n: position.count })
  }
  const { share, step } = position
  // The ends round up, for the same reason.
  const end = Math.ceil(step * 100 - 1e-9)
  if (share < step / 2) return t(lang, 'street.lowest', { n: end, units })
  if (share > 1 - 1.5 * step) return t(lang, 'street.highest', { n: end, units })
  return t(lang, 'street.above', { n: percent(share), units })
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
