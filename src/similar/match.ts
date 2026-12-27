// Copied unchanged from bogota-insights, web/similar/match.ts, where it is tested against the Python version.
// "Streets like this one": compares one street with all the others. No libraries, no layer names.
// The files it reads are described in docs/similar/format.md.

export const NO_DATA = 255
const TOP = 254

export interface Feature {
  id: string
  /** One byte per street: 0 to 254, or 255 for no data. */
  values: Uint8Array
}

export interface Streets {
  count: number
  /** Metres from any fixed corner; only distances between streets are used. */
  x: Float32Array
  y: Float32Array
  features: Feature[]
}

export interface Options {
  /** How many streets to return. */
  limit: number
  /** Matches start this far from the chosen street, in metres. */
  awayM: number
  /** Matches are at least this far from each other, in metres. */
  apartM: number
  /** A match needs data for this share of the weight, 0 to 1. */
  coverage: number
  /** The difference counted for a measure that only the other street lacks, 0 to 1. */
  unknown: number
}

export interface Reason {
  id: string
  /** Match minus chosen street, from -1 to 1. Positive: the match has more. */
  diff: number
}

export interface Match {
  row: number
  /** 0 is identical, 1 is opposite on every measure. */
  distance: number
  /** Measures that agree, the most telling first: those few streets in the city share. */
  alike: Reason[]
  /** Measures that differ, the largest difference first. */
  different: Reason[]
  /** Chosen measures this match has no data for. */
  unknown: string[]
}

export interface Result {
  matches: Match[]
  /** Measures compared. */
  used: string[]
  /** Measures asked for that the chosen street has no data for. They are left out. */
  missing: string[]
}

/** Two streets agree on a measure when they are this close in the city's order. */
export const ALIKE = 0.1
/** Beyond this, the measure is worth naming as a difference. */
export const DIFFERENT = 0.15

/** Shares each group's weight equally among its measures, so large groups do not dominate. */
export function spreadWeights(
  features: { id: string; group: string }[],
  groups: Record<string, number>,
): Record<string, number> {
  const size: Record<string, number> = {}
  for (const f of features) size[f.group] = (size[f.group] ?? 0) + 1
  return Object.fromEntries(
    features.map((f) => [f.id, (groups[f.group] ?? 0) / (size[f.group] ?? 1)]),
  )
}

export function findSimilar(
  streets: Streets,
  row: number,
  weights: Record<string, number>,
  options: Options,
): Result {
  const { count, x, y } = streets
  if (!Number.isInteger(row) || row < 0 || row >= count) throw new RangeError('Unknown street')
  const asked = streets.features.filter((f) => (weights[f.id] ?? 0) > 0)
  const used = asked.filter((f) => f.values[row] !== NO_DATA)
  const result: Result = {
    matches: [],
    used: used.map((f) => f.id),
    missing: asked.filter((f) => f.values[row] === NO_DATA).map((f) => f.id),
  }
  if (used.length === 0) return result

  const total = used.reduce((sum, f) => sum + weights[f.id]!, 0)
  const cost = new Float64Array(count)
  const lacking = new Float64Array(count)
  const table = new Float64Array(256)
  // How many streets agree with the chosen one on each measure, to tell rare traits from common.
  const agreeing: number[] = []
  for (const f of used) {
    const mine = f.values[row]!
    const w = weights[f.id]! / total
    for (let code = 0; code <= TOP; code++) table[code] = w * ((code - mine) / TOP) ** 2
    table[NO_DATA] = w * options.unknown ** 2
    let near = 0
    const reach = ALIKE * TOP
    const values = f.values
    for (let i = 0; i < count; i++) {
      const code = values[i]!
      cost[i]! += table[code]!
      if (code === NO_DATA) lacking[i]! += w
      else if (Math.abs(code - mine) <= reach) near++
    }
    agreeing.push(near)
  }
  const allowed = 1 - options.coverage + 1e-9
  for (let i = 0; i < count; i++) if (lacking[i]! > allowed) cost[i] = Infinity

  const clear = (centre: number, metres: number) => {
    const cx = x[centre]!
    const cy = y[centre]!
    const limit = metres * metres
    for (let i = 0; i < count; i++) {
      const dx = x[i]! - cx
      const dy = y[i]! - cy
      if (dx * dx + dy * dy < limit) cost[i] = Infinity
    }
    cost[centre] = Infinity
  }
  clear(row, options.awayM)

  while (result.matches.length < options.limit) {
    let best = -1
    let lowest = Infinity
    for (let i = 0; i < count; i++) {
      if (cost[i]! < lowest) {
        lowest = cost[i]!
        best = i
      }
    }
    if (best < 0) break
    const known = used
      .map((f, k) => ({ f, k }))
      .filter(({ f }) => f.values[best] !== NO_DATA)
      .map(({ f, k }) => ({
        id: f.id,
        diff: (f.values[best]! - f.values[row]!) / TOP,
        agreeing: agreeing[k]!,
      }))
    const plain = ({ id, diff }: Reason): Reason => ({ id, diff })
    result.matches.push({
      row: best,
      distance: Math.sqrt(lowest),
      alike: known
        .filter((r) => Math.abs(r.diff) <= ALIKE)
        .sort((a, b) => a.agreeing - b.agreeing)
        .map(plain),
      different: known
        .filter((r) => Math.abs(r.diff) >= DIFFERENT)
        .sort((a, b) => Math.abs(b.diff) - Math.abs(a.diff))
        .map(plain),
      unknown: used.filter((f) => f.values[best] === NO_DATA).map((f) => f.id),
    })
    clear(best, options.apartM)
  }
  return result
}
