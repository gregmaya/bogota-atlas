// MapLibre layers for one etapas layer, from its style hint alone (CLAUDE.md
// hard rule 1). Pure functions: no map, no fetch, so they are easy to test.
import type {
  DataDrivenPropertyValueSpecification,
  ExpressionSpecification,
  LayerSpecification,
} from 'maplibre-gl'
import {
  CATEGORICAL,
  INK,
  INK_MUTED,
  MUTED,
  sequentialRamp,
  HARM,
  interpolate,
  twoSided,
} from './ramps.ts'
import emphasis from '../content/emphasis.json'
import { reliefCategories, reliefColour } from './raster.ts'
import { type EtapasLayer, type FieldStats, GROUPS } from './types.ts'

/** Image id of the no-data hatch, added to the map by MapView. */
export const HATCH = 'atlas-no-data-hatch'

/** Classes used when the producer gives no breaks: even steps between the file's min and max. */
export const FALLBACK_CLASSES = 5

export interface Classes {
  /** Value where each class starts, ascending. */
  starts: number[]
  colours: string[]
  /** true when the producer supplied the breaks; false for the even-step fallback. */
  fromProducer: boolean
}

export function evenStarts(min: number, max: number, n: number): number[] {
  if (max <= min) return [min]
  return Array.from({ length: n }, (_, i) => min + ((max - min) * i) / n)
}

function coloursOf({ group, style }: EtapasLayer, starts: number[]): string[] {
  if (style.middle !== undefined) return twoSided(starts, style.middle, style.good)
  return style.ramp === 'harm'
    ? interpolate(HARM, starts.length)
    : sequentialRamp(group, starts.length)
}

/**
 * A rating such as 1 to 6: every whole number has a class of its own and nothing lies
 * beyond the last. It is read as a list of steps, not as ranges.
 */
export function isRating({ style }: EtapasLayer, stats: FieldStats): boolean {
  const { breaks, field, muted } = style
  return (
    breaks !== undefined &&
    breaks.length > 1 &&
    breaks.every((b, i) => Number.isInteger(b) && b === breaks[0] + i) &&
    // Zero for "no estrato" is grey context, not a step below the first.
    (stats.min === breaks[0] || (muted?.field === field && stats.min === muted.value)) &&
    stats.max === breaks.at(-1)
  )
}

export function sequentialClasses(layer: EtapasLayer, stats: FieldStats): Classes | null {
  const breaks = layer.style.breaks
  const starts =
    breaks ??
    (stats.min !== undefined && stats.max !== undefined
      ? evenStarts(stats.min, stats.max, FALLBACK_CLASSES)
      : null)
  if (!starts) return null
  return {
    starts,
    colours: coloursOf(layer, starts),
    fromProducer: Boolean(breaks),
  }
}

/** Blank strings are missing data, not a category (CLAUDE.md hard rule 5). */
const isBlank = (v: string | number) => typeof v === 'string' && v.trim() === ''

/** The values of a categorical layer: in the producer's order when it names them. */
export function categories(stats: FieldStats, layer?: EtapasLayer): (string | number)[] {
  const named = Object.keys(layer?.style.labels ?? {})
  // Images carry no list of values, so their categories are the named ones.
  if (layer?.geometry === 'raster') return named
  const values = (stats.values ?? []).filter((v) => !isBlank(v))
  if (!named.length) return values
  const rank = (v: string | number) => {
    const index = named.indexOf(String(v))
    return index < 0 ? named.length : index
  }
  return values.sort((a, b) => rank(a) - rank(b))
}

function missing(layer: EtapasLayer, stats: FieldStats): ExpressionSpecification {
  const field = layer.style.field
  const blanks = (stats.values ?? []).filter(isBlank)
  const absent: ExpressionSpecification = ['!', ['has', field]]
  return blanks.length ? ['any', absent, ['in', ['get', field], ['literal', blanks]]] : absent
}

function colourExpression(
  layer: EtapasLayer,
  stats: FieldStats,
): DataDrivenPropertyValueSpecification<string> | null {
  const field = layer.style.field
  if (layer.style.kind === 'sequential') {
    const classes = sequentialClasses(layer, stats)
    if (!classes) return null
    const [first, ...rest] = classes.colours
    const steps = rest.flatMap((colour, i) => [classes.starts[i + 1], colour])
    return steps.length
      ? (['step', ['to-number', ['get', field]], first, ...steps] as ExpressionSpecification)
      : first
  }
  if (layer.style.kind === 'categorical') {
    const values = categories(stats, layer)
    if (!values.length) return INK_MUTED
    // Fixed order; anything past the palette folds into muted ink.
    const pairs = values.flatMap((v, i) => [v, CATEGORICAL[i] ?? INK_MUTED])
    return ['match', ['get', field], ...pairs, INK_MUTED] as unknown as ExpressionSpecification
  }
  return INK
}

/**
 * Data line width in pixels, growing with zoom so dense networks stay legible
 * at city scale and don't look sparse up close (docs/style.md). `scale` thins
 * it for muted context. Outlines keep a fixed width.
 */
export function lineWidth(scale = 1): ExpressionSpecification {
  const stops: [number, number][] = [
    [11, 0.65],
    [14, 1.75],
    [16, 4.2],
  ]
  return [
    'interpolate',
    ['exponential', 1.6],
    ['zoom'],
    ...stops.flatMap(([zoom, width]) => [zoom, Math.round(width * scale * 100) / 100]),
  ] as ExpressionSpecification
}

export const LINE_WIDTH = lineWidth()

/** Categories that would vanish among the others at city scale, drawn thicker (content, by layer id). */
const STRONG: Record<string, string[]> = emphasis
const STRONG_SCALE = 3.5

function dataWidth({ id, style }: EtapasLayer): ExpressionSpecification {
  const strong = STRONG[id]
  if (!strong) return LINE_WIDTH
  const [kind, curve, zoom, ...stops] = lineWidth() as unknown[]
  return [
    kind,
    curve,
    zoom,
    ...stops.map((stop, i) =>
      i % 2
        ? [
            'case',
            ['in', ['get', style.field], ['literal', strong]],
            (stop as number) * STRONG_SCALE,
            stop,
          ]
        : stop,
    ),
  ] as ExpressionSpecification
}

/** The named categories with their colours, without reading the file. */
export const categoryColours = ({ style }: EtapasLayer) =>
  Object.values(style.labels ?? {}).map((label, i) => ({
    label,
    colour: CATEGORICAL[i] ?? INK_MUTED,
  }))

/** Share of the data line width used for muted context lines. */
const MUTED_SCALE = 0.6
/** Share of the data line width left pale on streets with a marked note. */
const MARK_SCALE = 0.45
const PAPER = '#ffffff'

/**
 * The MapLibre layers that draw one etapas layer. `key` is producer/id; it is
 * also the source id, unless layers share a file. Order inside the result is draw order.
 */
export function layerSpecs(
  key: string,
  layer: EtapasLayer,
  stats: FieldStats,
  source = key,
): LayerSpecification[] {
  const base = {
    source,
    'source-layer': layer.source_layer ?? layer.id,
    minzoom: layer.minzoom,
  }
  const { kind, field, dash } = layer.style

  if (layer.geometry === 'raster') return rasterSpecs(key, layer, stats, source)

  if (kind === 'outline') {
    return [
      {
        ...base,
        id: `${key}/outline`,
        type: 'line',
        paint: {
          'line-color': INK,
          'line-width': 1.25,
          ...(dash ? { 'line-dasharray': [2, 2] } : {}),
        },
      },
    ]
  }

  const colour = colourExpression(layer, stats)
  // Muted context (style.muted) is drawn grey underneath and kept out of the data and no-data layers.
  const muted = layer.style.muted
  const isMuted: ExpressionSpecification | null = muted
    ? ['==', ['get', muted.field], muted.value]
    : null
  const notMuted = (filter: ExpressionSpecification): ExpressionSpecification =>
    isMuted ? ['all', ['!', isMuted], filter] : filter
  const noData = notMuted(missing(layer, stats))
  const hasData = notMuted(['!', missing(layer, stats)])
  const specs: LayerSpecification[] = []
  if (isMuted) specs.push(mutedSpec(base, key, layer.geometry, isMuted))

  if (layer.geometry === 'polygon') {
    specs.push({
      ...base,
      id: `${key}/no-data`,
      type: 'fill',
      filter: noData,
      paint: { 'fill-pattern': HATCH },
    })
    if (colour) {
      specs.push({
        ...base,
        id: `${key}/fill`,
        type: 'fill',
        filter: hasData,
        // White edges part neighbours. A layer of one kind has none to part, and its slender
        // shapes, such as bike lanes, would vanish under them.
        paint: {
          'fill-color': colour,
          ...(kind === 'categorical' && categories(stats, layer).length < 2
            ? {}
            : { 'fill-outline-color': '#ffffff' }),
        },
      })
    }
  } else if (layer.geometry === 'line') {
    specs.push({
      ...base,
      id: `${key}/no-data`,
      type: 'line',
      filter: noData,
      paint: { 'line-color': INK_MUTED, 'line-width': LINE_WIDTH, 'line-dasharray': [1, 2] },
    })
    if (colour) {
      specs.push({
        ...base,
        id: `${key}/line`,
        type: 'line',
        filter: hasData,
        // Higher values drawn on top of lower ones.
        layout:
          kind === 'sequential'
            ? { 'line-sort-key': ['to-number', ['get', field]] }
            : STRONG[layer.id]
              ? {
                  'line-sort-key': [
                    'case',
                    ['in', ['get', field], ['literal', STRONG[layer.id]]],
                    1,
                    0,
                  ],
                }
              : {},
        paint: { 'line-color': colour, 'line-width': dataWidth(layer) },
      })
    }
    for (const { field: flag, mark, values } of layer.notes ?? []) {
      if (!mark || !colour) continue
      specs.push({
        ...base,
        id: `${key}/mark-${flag}`,
        type: 'line',
        filter: [
          'all',
          hasData,
          values ? ['in', ['get', flag], ['literal', values]] : ['==', ['get', flag], true],
        ],
        // A pale core leaves the colour readable at both edges.
        paint: { 'line-color': PAPER, 'line-width': lineWidth(MARK_SCALE) },
      })
    }
  } else {
    specs.push({
      ...base,
      id: `${key}/no-data`,
      type: 'circle',
      filter: noData,
      paint: {
        'circle-color': '#ffffff',
        'circle-stroke-color': INK_MUTED,
        'circle-stroke-width': 1,
        'circle-radius': 3,
      },
    })
    if (colour) {
      specs.push({
        ...base,
        id: `${key}/circle`,
        type: 'circle',
        filter: hasData,
        layout: kind === 'sequential' ? { 'circle-sort-key': ['to-number', ['get', field]] } : {},
        paint: {
          'circle-color': colour,
          'circle-radius': 4,
          'circle-stroke-color': '#ffffff',
          'circle-stroke-width': 1,
        },
      })
    }
  }
  return specs
}

function rasterSpecs(
  key: string,
  layer: EtapasLayer,
  stats: FieldStats,
  source: string,
): LayerSpecification[] {
  if (!layer.encoding) return []
  const classes = layer.style.kind === 'sequential' ? sequentialClasses(layer, stats) : null
  const values = categories(stats, layer)
  const colour = classes
    ? reliefColour(classes.starts, classes.colours, layer.encoding)
    : reliefCategories(
        values.map(Number),
        values.map((_, i) => CATEGORICAL[i] ?? INK_MUTED),
        layer.encoding,
      )
  return [
    {
      id: `${key}/pixels`,
      type: 'color-relief',
      source,
      minzoom: layer.minzoom,
      // Nearest: a pixel is a measurement, so no invented values between two of them.
      paint: { 'color-relief-color': colour, resampling: 'nearest' },
    },
  ]
}

function mutedSpec(
  base: { source: string; 'source-layer': string; minzoom: number },
  key: string,
  geometry: EtapasLayer['geometry'],
  filter: ExpressionSpecification,
): LayerSpecification {
  const id = `${key}/muted`
  if (geometry === 'polygon') {
    return { ...base, id, type: 'fill', filter, paint: { 'fill-color': MUTED } }
  }
  if (geometry === 'line') {
    return {
      ...base,
      id,
      type: 'line',
      filter,
      paint: { 'line-color': MUTED, 'line-width': lineWidth(MUTED_SCALE) },
    }
  }
  return {
    ...base,
    id,
    type: 'circle',
    filter,
    paint: { 'circle-color': MUTED, 'circle-radius': 3 },
  }
}

/** Draw order: GROUPS, so poblacion lowest and context on top (ADR-0006). */
export function byGroup<T extends { layer: EtapasLayer }>(layers: T[]): T[] {
  return [...layers].sort((a, b) => GROUPS.indexOf(a.layer.group) - GROUPS.indexOf(b.layer.group))
}
