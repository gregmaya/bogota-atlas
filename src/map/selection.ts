// The picked street, outlined in --accent under the data so its own colour stays
// visible (docs/style.md, Map). Drawn from the visible layer's tiles, by segment_id.
import type { ExpressionSpecification, Map as MapLibreMap } from 'maplibre-gl'
import { INK } from '../etapas/ramps.ts'
import { SEGMENT_ID } from '../street/profile.ts'
import { type LayerWithStats, layerIds, sourceOf } from './etapasLayers.ts'

const ACCENT = '#ffcc00' // --accent in src/styles/tokens.css
const EDGE = 'atlas-selection-edge'
const LINE = 'atlas-selection'

const width = (extra: number): ExpressionSpecification => [
  'interpolate',
  ['exponential', 1.6],
  ['zoom'],
  11,
  4 + extra,
  14,
  7 + extra,
  16,
  11 + extra,
]

export function showSelection(
  map: MapLibreMap,
  selection: { layer: LayerWithStats; id: string } | null,
) {
  for (const id of [LINE, EDGE]) if (map.getLayer(id)) map.removeLayer(id)
  if (!selection || !map.getSource(sourceOf(selection.layer))) return
  const { key, layer } = selection.layer
  const before = layerIds(map, key)[0]
  for (const [id, colour, extra] of [
    [EDGE, INK, 2],
    [LINE, ACCENT, 0],
  ] as const) {
    map.addLayer(
      {
        id,
        type: 'line',
        source: sourceOf(selection.layer),
        'source-layer': layer.source_layer ?? layer.id,
        filter: ['==', ['get', SEGMENT_ID], selection.id],
        layout: { 'line-cap': 'round' },
        paint: { 'line-color': colour, 'line-width': width(extra) },
      },
      before,
    )
  }
}
