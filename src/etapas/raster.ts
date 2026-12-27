// Raster layers hold values, not colours, so the atlas colours them with the same
// ramps and breaks as every other layer (contract-notes item 14, ADR-0012).
//   raw = red * 256 + green; raw 0 is no data; value = offset + scale * raw
import type { ExpressionSpecification } from 'maplibre-gl'
import type { EtapasLayer } from './types.ts'

type Encoding = NonNullable<EtapasLayer['encoding']>

/** Tells MapLibre to read a pixel's raw number; its name for that is elevation. */
export const RAW_ENCODING = {
  encoding: 'custom',
  redFactor: 256,
  greenFactor: 1,
  blueFactor: 0,
  baseShift: 0,
} as const

const MAX_RAW = 65535
const NO_DATA = 'rgba(0, 0, 0, 0)'

export function valueOf(red: number, green: number, { scale, offset }: Encoding): number | null {
  const raw = red * 256 + green
  // Twelve digits: hides the last bits of 0.1 + 0.2, keeps every real difference.
  return raw === 0 ? null : Number((offset + scale * raw).toPrecision(12))
}

/** Lowest raw number whose value is at least `value`; never 0, which is no data. */
export const rawFrom = (value: number, { scale, offset }: Encoding) =>
  Math.max(1, Math.ceil(Number(((value - offset) / scale).toPrecision(12))))

/** Raw numbers `from` to `to`, both included, in one flat colour. */
interface Run {
  from: number
  to: number
  colour: string
}

/**
 * MapLibre only blends between colours, and keeps whole numbers as stops. Raw values are
 * whole too, so giving both ends of a run the same colour makes the classes exactly flat.
 */
function flat(runs: Run[]): ExpressionSpecification {
  const stops = new Map<number, string>([[0, NO_DATA]])
  const sorted = [...runs].sort((a, b) => a.from - b.from)
  sorted.forEach(({ from, to, colour }, i) => {
    if (!stops.has(from - 1)) stops.set(from - 1, NO_DATA)
    stops.set(from, colour)
    stops.set(to, colour)
    if (to < MAX_RAW && sorted[i + 1]?.from !== to + 1) stops.set(to + 1, NO_DATA)
  })
  if (!stops.has(MAX_RAW)) stops.set(MAX_RAW, NO_DATA)
  return ['interpolate', ['linear'], ['elevation'], ...[...stops].flat()] as ExpressionSpecification
}

/** Colour per pixel by class; no data is transparent. */
export function reliefColour(starts: number[], colours: string[], encoding: Encoding) {
  // The first class also takes anything below its start, as on every other layer.
  const from = starts.map((start, i) => (i === 0 ? 1 : rawFrom(start, encoding)))
  const runs = from.map((raw, i) => ({
    from: raw,
    to: (from[i + 1] ?? MAX_RAW + 1) - 1,
    colour: colours[i],
  }))
  // A class narrower than one raw step holds no pixel.
  return flat(runs.filter((run) => run.to >= run.from))
}

/** Each category code in its own colour; other codes are transparent. */
export const reliefCategories = (values: number[], colours: string[], encoding: Encoding) =>
  flat(
    values.map((value, i) => {
      const raw = rawFrom(value, encoding)
      return { from: raw, to: raw, colour: colours[i] }
    }),
  )
