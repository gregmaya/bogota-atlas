// Choosing one block, or several that follow each other along a street.
import { type Chain, type Match, type Streets, lineSpan, wholeStreet } from './match.ts'

/** Places in the chain: the block that was tapped, and the first and last block chosen. */
export interface Stretch {
  anchor: number
  from: number
  to: number
}

export const single = (place: number): Stretch => ({ anchor: place, from: place, to: place })

/** Rows of the chosen blocks. Without the chain file, a place is simply a row. */
export const rowsOf = (chain: Chain | undefined, { from, to }: Stretch): number[] =>
  chain ? Array.from(chain.rows.subarray(from, to + 1)) : [from]

/** After a tap: a block further along the same line is reached, any other starts again. */
export function tapped(chain: Chain | undefined, now: Stretch | null, place: number): Stretch {
  if (!chain || !now) return single(place)
  const [first, last] = lineSpan(chain, now.from)
  if (place >= first && place < now.from) return { ...now, from: place }
  if (place <= last && place > now.to) return { ...now, to: place }
  return single(place)
}

/** What the reader can do with the chosen blocks. Null where there is nothing to do. */
export function choices(chain: Chain, now: Stretch, longestM: number) {
  const [first, last] = lineSpan(chain, now.from)
  const [from, to] = wholeStreet(chain, now.anchor, longestM)
  return {
    /** The whole line, whatever its names: every block that can be added. */
    line: Array.from(chain.rows.subarray(first, last + 1)),
    before: now.from > first ? { ...now, from: now.from - 1 } : null,
    after: now.to < last ? { ...now, to: now.to + 1 } : null,
    whole: to > from && (now.from !== from || now.to !== to) ? { ...now, from, to } : null,
    /** The street is longer than we compare, so "whole" is only part of it. */
    cut: !chain.first[from] || (to < last && !chain.first[to + 1]),
    one: now.to > now.from ? single(now.anchor) : null,
  }
}

export const metresOf = (chain: Chain, rows: number[]) =>
  rows.reduce((sum, row) => sum + chain.metres[chain.at[row]!]!, 0)

/** Where one block lies as seen from the next: the wider of the two differences decides. */
export function heading({ x, y }: Streets, from: number, to: number) {
  const dx = x[to]! - x[from]!
  const dy = y[to]! - y[from]!
  if (Math.abs(dx) > Math.abs(dy)) return dx > 0 ? 'east' : 'west'
  return dy > 0 ? 'north' : 'south'
}

/** A stretch in the URL, counted from the picked block: "1" is that block alone, "-2,3" six. */
export const stretchParam = (now: Stretch, picked: number) =>
  now.from === picked && now.to === picked ? '1' : `${now.from - picked},${now.to - picked}`

export function stretchFromParam(chain: Chain | undefined, value: string | null, picked: number) {
  const [a, b] = (value ?? '').split(',').map(Number)
  if (!chain || !Number.isInteger(a) || !Number.isInteger(b) || a > b) return single(picked)
  const [first, last] = lineSpan(chain, picked)
  const from = Math.max(first, picked + a)
  const to = Math.min(last, picked + b)
  if (from > to) return single(picked)
  return { anchor: Math.min(to, Math.max(from, picked)), from, to }
}

/** How far apart two streets are on one topic, from 0 (almost equal) to 3; null without data. */
const LIMITS = [0.1, 0.2, 0.35]
export function topicLevel(match: Match, ids: Set<string>): 0 | 1 | 2 | 3 | null {
  const gaps = match.all.filter((r) => ids.has(r.id)).map((r) => r.diff)
  if (!gaps.length) return null
  const gap = Math.sqrt(gaps.reduce((sum, d) => sum + d * d, 0) / gaps.length)
  const level = LIMITS.findIndex((limit) => gap <= limit)
  return (level < 0 ? 3 : level) as 0 | 1 | 2 | 3
}
