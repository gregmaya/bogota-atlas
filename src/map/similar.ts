// The chosen blocks, the line they can grow along and the similar streets, outlined under
// the data so its own colours stay visible (docs/style.md, Similar streets).
import type { ExpressionSpecification, Map as MapLibreMap } from 'maplibre-gl'
import { INK } from '../etapas/ramps.ts'
import { SEGMENT_ID } from '../street/profile.ts'
import { type LayerWithStats, layerIds, sourceOf } from './etapasLayers.ts'

/** Segment ids to outline. */
export interface Outlines {
  chosen: string[]
  /** Every block that can still be added. */
  line: string[]
  matches: string[]
}

const PALE = '#ffe999' // --accent, lightened: could be picked, not picked yet
const ACCENT = '#ffcc00' // --accent in src/styles/tokens.css
const NAMES = ['line', 'matches', 'chosen-edge', 'chosen'].map((n) => `atlas-similar-${n}`)

const width = (far: number, near: number): ExpressionSpecification => [
  'interpolate',
  ['exponential', 1.6],
  ['zoom'],
  11,
  far,
  16,
  near,
]

/** `streets` is any layer on the same network; `above` the data layer on screen, if any. */
export function showOutlines(
  map: MapLibreMap,
  outlines: Outlines | null,
  streets: LayerWithStats | undefined,
  above: string[],
  labels: string | undefined,
) {
  for (const id of NAMES) if (map.getLayer(id)) map.removeLayer(id)
  if (!outlines || !streets || !map.getSource(sourceOf(streets))) return
  // Under the streets on screen. Over an image or an area, which would hide them.
  const own = layerIds(map, streets.key)
  const before = own.find((id) => above.includes(id)) ?? labels
  const paint = [
    [outlines.line, PALE, width(4, 12)],
    [outlines.matches, INK, width(5, 13)],
    [outlines.chosen, INK, width(7, 16)],
    [outlines.chosen, ACCENT, width(5, 12)],
  ] as const
  paint.forEach(([ids, colour, wide], i) => {
    if (!ids.length) return
    map.addLayer(
      {
        id: NAMES[i],
        type: 'line',
        source: sourceOf(streets),
        'source-layer': streets.layer.source_layer ?? streets.layer.id,
        filter: ['in', ['get', SEGMENT_ID], ['literal', [...ids]]],
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: { 'line-color': colour, 'line-width': wide },
      },
      before,
    )
  })
}
