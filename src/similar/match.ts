// "Streets like this one": compares one block, or several in a row, with the rest of the city.
// No libraries, no layer names. The files it reads are described in docs/similar/format.md.

export const NO_DATA = 255
const TOP = 254

export interface Feature {
  id: string
  /** One byte per block: 0 to 254, or 255 for no data. */
  values: Uint8Array
}

/** Blocks in the order they follow each other, line by line. */
export interface Chain {
  /** Row of the block at each position. */
  rows: Uint32Array
  /** 1 where a new line starts, 2 where the line goes on under another name, else 0. */
  first: Uint8Array
  /** Length of the block at each position. */
  metres: Uint16Array
  /** Position of each row. */
  at: Uint32Array
}

export interface Streets {
  count: number
  /** Metres from any fixed corner; only distances between streets are used. */
  x: Float32Array
  y: Float32Array
  features: Feature[]
  /** Needed only to choose or compare more than one block. */
  chain?: Chain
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
  /** With several blocks: a match is at most this many times longer or shorter. */
  lengthRatio?: number
  /** With several blocks: a measure counts if this share of the length has data. */
  known?: number
}

export interface Reason {
  id: string
  /** Match minus chosen street, from -1 to 1. Positive: the match has more. */
  diff: number
  /** Share of the city's streets that also agree with the chosen one on this, 0 to 1. */
  common: number
}

export interface Match {
  /** The block in the middle. */
  row: number
  /** All its blocks, in order. */
  rows: number[]
  /** 0 is identical, 1 is opposite on every measure. */
  distance: number
  /** 100 is identical, 0 is as different as a typical street of the city. */
  score: number
  /** Every measure both have data for, in the order of the files. */
  all: Reason[]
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
  /** Position of the chosen street on each measure used, 0 to 1. */
  chosen: Record<string, number>
  /** Streets, or stretches of similar length, it was compared with. */
  compared: number
  /** Distance to the middle one of those: what a typical street differs by. */
  typical: number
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

/** First and last position of the line a block belongs to, whatever its names. */
export function lineSpan(chain: Chain, position: number): [number, number] {
  let from = position
  let to = position
  while (chain.first[from] !== 1) from--
  while (to + 1 < chain.rows.length && chain.first[to + 1] !== 1) to++
  return [from, to]
}

/** The street around a block while its name lasts, or as much of it as fits in `longestM` metres. */
export function wholeStreet(chain: Chain, position: number, longestM: number): [number, number] {
  let low = position
  let high = position
  while (!chain.first[low]) low--
  while (high + 1 < chain.rows.length && !chain.first[high + 1]) high++
  let from = position
  let to = position
  let metres = chain.metres[position]!
  for (let moved = true; moved;) {
    moved = false
    if (from > low && metres + chain.metres[from - 1]! <= longestM) {
      metres += chain.metres[--from]!
      moved = true
    }
    if (to < high && metres + chain.metres[to + 1]! <= longestM) {
      metres += chain.metres[++to]!
      moved = true
    }
  }
  return [from, to]
}

/** For each start, the last position of the stretch whose length is closest to `target`, or -1. */
function stretches(chain: Chain, target: number, ratio: number): Int32Array {
  const n = chain.rows.length
  const last = new Int32Array(n).fill(-1)
  for (let from = 0; from < n; from++) {
    let to = from
    let metres = chain.metres[from]!
    while (metres < target && to + 1 < n && !chain.first[to + 1]) {
      const longer = metres + chain.metres[to + 1]!
      if (longer - target >= target - metres) break
      metres = longer
      to++
    }
    if (metres >= target / ratio && metres <= target * ratio) last[from] = to
  }
  return last
}

/**
 * `chosen` is one row, or several that follow each other along a street. One block is compared
 * with single blocks; several, with stretches of similar length, each measure averaged by length.
 */
export function findSimilar(
  streets: Streets,
  chosen: number | number[],
  weights: Record<string, number>,
  options: Options,
): Result {
  const { x, y, chain } = streets
  const mineRows = Array.isArray(chosen) ? chosen : [chosen]
  if (!mineRows.length || mineRows.some((r) => !Number.isInteger(r) || r < 0 || r >= streets.count))
    throw new RangeError('Unknown street')
  const several = mineRows.length > 1
  if (several && !chain) throw new Error('Several blocks need the chain file')
  const need = options.known ?? 0.5

  // Candidates: from position i to last[i]. With one block, position is simply the row.
  const n = streets.count
  const rowAt = (p: number) => (several ? chain!.rows[p]! : p)
  const length = (r: number) => (several ? chain!.metres[chain!.at[r]!]! : 1)
  const target = mineRows.reduce((sum, r) => sum + length(r), 0)
  const last = several ? stretches(chain!, target, options.lengthRatio ?? 1.5) : null
  const before = new Float64Array(n + 1) // metres before each position
  if (several) for (let p = 0; p < n; p++) before[p + 1] = before[p]! + chain!.metres[p]!

  const average = (values: Uint8Array): number => {
    let sum = 0
    let known = 0
    for (const r of mineRows) {
      if (values[r] === NO_DATA) continue
      sum += values[r]! * length(r)
      known += length(r)
    }
    return known > 0 && known >= need * target ? sum / known : NaN
  }
  const asked = streets.features.filter((f) => (weights[f.id] ?? 0) > 0)
  const own = new Map(asked.map((f) => [f.id, average(f.values)]))
  const used = asked.filter((f) => !Number.isNaN(own.get(f.id)!))
  const result: Result = {
    matches: [],
    used: used.map((f) => f.id),
    missing: asked.filter((f) => !used.includes(f)).map((f) => f.id),
    chosen: Object.fromEntries(used.map((f) => [f.id, own.get(f.id)! / TOP])),
    compared: 0,
    typical: 0,
  }
  if (used.length === 0) return result

  const total = used.reduce((sum, f) => sum + weights[f.id]!, 0)
  const cost = new Float64Array(n)
  const lacking = new Float64Array(n)
  const table = new Float64Array(256)
  const sums = new Float64Array(n + 1)
  const knowns = new Float64Array(n + 1)
  const reach = ALIKE * TOP + 1e-9
  // How many streets agree with the chosen one on each measure, to tell rare traits from common.
  const agreeing: number[] = []
  for (const f of used) {
    const mine = own.get(f.id)!
    const w = weights[f.id]! / total
    const values = f.values
    let near = 0
    let seen = 0
    if (!last) {
      for (let code = 0; code <= TOP; code++) table[code] = w * ((code - mine) / TOP) ** 2
      table[NO_DATA] = w * options.unknown ** 2
      for (let i = 0; i < n; i++) {
        const code = values[i]!
        cost[i]! += table[code]!
        if (code === NO_DATA) lacking[i]! += w
        else {
          seen++
          if (Math.abs(code - mine) <= reach) near++
        }
      }
    } else {
      for (let p = 0; p < n; p++) {
        const code = values[chain!.rows[p]!]!
        const m = code === NO_DATA ? 0 : chain!.metres[p]!
        sums[p + 1] = sums[p]! + code * m
        knowns[p + 1] = knowns[p]! + m
      }
      for (let p = 0; p < n; p++) {
        if (last[p]! < 0) continue
        const end = last[p]! + 1
        const known = knowns[end]! - knowns[p]!
        if (known <= 0 || known < need * (before[end]! - before[p]!)) {
          cost[p]! += w * options.unknown ** 2
          lacking[p]! += w
          continue
        }
        const gap = (sums[end]! - sums[p]!) / known - mine
        cost[p]! += w * (gap / TOP) ** 2
        seen++
        if (Math.abs(gap) <= reach) near++
      }
    }
    agreeing.push(near / Math.max(seen, 1))
  }
  const allowed = 1 - options.coverage + 1e-9
  for (let i = 0; i < n; i++)
    if (lacking[i]! > allowed || (last && last[i]! < 0)) cost[i] = Infinity

  // What a typical street differs by, before the nearby ones are set aside.
  const finite = cost.filter((c) => c < Infinity).sort()
  result.compared = finite.length
  result.typical = finite.length ? Math.sqrt(finite[finite.length >> 1]!) : 0

  const clear = (centres: number[], metres: number) => {
    const limit = metres * metres
    const blocked = new Uint8Array(n)
    for (const c of centres) {
      const cx = x[c]!
      const cy = y[c]!
      for (let i = 0; i < n; i++) {
        const dx = x[i]! - cx
        const dy = y[i]! - cy
        if (dx * dx + dy * dy < limit) blocked[i] = 1
      }
      blocked[c] = 1
    }
    if (!last) {
      for (let i = 0; i < n; i++) if (blocked[i]) cost[i] = Infinity
      return
    }
    // A stretch is out when any of its blocks is.
    let next = n // the closest blocked position from here on
    for (let p = n - 1; p >= 0; p--) {
      if (blocked[chain!.rows[p]!]) next = p
      if (next <= last[p]!) cost[p] = Infinity
    }
  }
  clear(mineRows, options.awayM)

  const plain = ({ id, diff, common }: Reason): Reason => ({ id, diff, common })
  while (result.matches.length < options.limit) {
    let best = -1
    let lowest = Infinity
    for (let i = 0; i < n; i++) {
      if (cost[i]! < lowest) {
        lowest = cost[i]!
        best = i
      }
    }
    if (best < 0) break
    const end = last ? last[best]! : best
    const rows = Array.from({ length: end - best + 1 }, (_, k) => rowAt(best + k))
    const size = rows.reduce((sum, r) => sum + length(r), 0)
    const known: Reason[] = []
    const unknown: string[] = []
    used.forEach((f, k) => {
      let sum = 0
      let have = 0
      for (const r of rows) {
        if (f.values[r] === NO_DATA) continue
        sum += f.values[r]! * length(r)
        have += length(r)
      }
      if (have <= 0 || have < need * size) unknown.push(f.id)
      else known.push({ id: f.id, diff: (sum / have - own.get(f.id)!) / TOP, common: agreeing[k]! })
    })
    const distance = Math.sqrt(lowest)
    result.matches.push({
      row: rows[rows.length >> 1]!,
      rows,
      distance,
      score: result.typical > 0 ? Math.max(0, 100 * (1 - distance / result.typical)) : 0,
      all: known,
      alike: known
        .filter((r) => Math.abs(r.diff) <= ALIKE)
        .sort((a, b) => a.common - b.common)
        .map(plain),
      different: known
        .filter((r) => Math.abs(r.diff) >= DIFFERENT)
        .sort((a, b) => Math.abs(b.diff) - Math.abs(a.diff))
        .map(plain),
      unknown,
    })
    clear(rows, options.apartM)
  }
  return result
}

/**
 * The value behind the codes, from the city's scale in the files: an approximate average by
 * length. `none` is true when every block has none (no shops, flat, on the cycle lane).
 */
export function valueOf(
  streets: Streets,
  feature: Feature,
  scale: number[],
  rows: number[],
): { value: number; none: boolean } | null {
  let sum = 0
  let known = 0
  let none = true
  for (const r of rows) {
    const code = feature.values[r]!
    if (code === NO_DATA) continue
    const m = rows.length > 1 && streets.chain ? streets.chain.metres[streets.chain.at[r]!]! : 1
    const place = (code / TOP) * (scale.length - 1)
    const low = Math.floor(place)
    const a = scale[low]!
    sum += m * (a + (place - low) * ((scale[low + 1] ?? a) - a))
    known += m
    if (code > 0) none = false
  }
  return known > 0 ? { value: sum / known, none } : null
}
