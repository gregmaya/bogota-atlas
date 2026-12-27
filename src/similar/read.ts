// Reads the files that describe the streets (docs/similar/format.md). No libraries.
import type { Chain, Streets } from './match.ts'

export interface Meta {
  count: number
  index: { file: string; bounds: [number, number, number, number] }
  files: { file: string; features: string[] }[]
  /** The order of blocks along each street. Without it, only single blocks can be compared. */
  chain?: { file: string }
}

const METRES_PER_DEGREE = 111_320

/** One uint32 per block: row (17 bits), starts a line (1), changes name (1), metres (13). */
function readChain(data: ArrayBuffer, n: number): Chain {
  if (data.byteLength !== n * 4) throw new Error('Chain file does not fit')
  const view = new DataView(data)
  const chain: Chain = {
    rows: new Uint32Array(n),
    first: new Uint8Array(n),
    metres: new Uint16Array(n),
    at: new Uint32Array(n),
  }
  for (let p = 0; p < n; p++) {
    const word = view.getUint32(p * 4, true)
    const row = word & 0x1ffff
    chain.rows[p] = row
    chain.first[p] = (word >>> 17) & 3
    chain.metres[p] = word >>> 19
    chain.at[row] = p
  }
  return chain
}

/** `parts` holds the index file and any of the measure files, by file name. */
export function readStreets(meta: Meta, parts: Record<string, ArrayBuffer>) {
  const n = meta.count
  const index = parts[meta.index.file]
  if (!index || index.byteLength !== n * 10) throw new Error('Index file does not fit')
  const ids = new Uint8Array(index, 0, n * 6)
  const view = new DataView(index)
  const [west, south, east, north] = meta.index.bounds
  const lon = (i: number) => west + (view.getUint16(n * 6 + i * 2, true) / 65535) * (east - west)
  const lat = (i: number) => south + (view.getUint16(n * 8 + i * 2, true) / 65535) * (north - south)
  const x = new Float32Array(n)
  const y = new Float32Array(n)
  const shrink = Math.cos((((south + north) / 2) * Math.PI) / 180)
  for (let i = 0; i < n; i++) {
    x[i] = (lon(i) - west) * METRES_PER_DEGREE * shrink
    y[i] = (lat(i) - south) * METRES_PER_DEGREE
  }
  const features = meta.files.flatMap(({ file, features }) => {
    const data = parts[file]
    if (!data) return [] // A file that did not load leaves its measures out.
    if (data.byteLength !== n * features.length) throw new Error(`${file} does not fit`)
    return features.map((id, k) => ({ id, values: new Uint8Array(data, k * n, n) }))
  })
  const order = meta.chain && parts[meta.chain.file]
  const streets: Streets = {
    count: n,
    x,
    y,
    features,
    ...(order && { chain: readChain(order, n) }),
  }

  const idOf = (row: number) => {
    let text = ''
    for (let k = 0; k < 6; k++) text += ids[row * 6 + k]!.toString(16).padStart(2, '0')
    return text
  }
  /** Rows are sorted by segment_id. Returns -1 when the street is not in the files. */
  const rowOf = (id: string) => {
    let low = 0
    let high = n - 1
    while (low <= high) {
      const mid = (low + high) >> 1
      const at = idOf(mid)
      if (at === id) return mid
      if (at < id) low = mid + 1
      else high = mid - 1
    }
    return -1
  }
  return { streets, idOf, rowOf, lngLat: (row: number): [number, number] => [lon(row), lat(row)] }
}
