// Etapas layers on the map, between the basemap and its labels (ADR-0007).
// Every layer is added once, hidden; visibility follows app state.
import type { LayerSpecification, Map as MapLibreMap } from 'maplibre-gl'
import { isOverlay } from '../panels/entries.ts'
import { RAW_ENCODING } from '../etapas/raster.ts'
import { HATCH, byGroup, layerSpecs } from '../etapas/style.ts'
import type { FieldStats, LoadedLayer } from '../etapas/types.ts'

export type LayerWithStats = LoadedLayer & { stats: FieldStats }

/** One map source per file, so layers that share a file load its tiles once. */
export const sourceOf = (loaded: LoadedLayer) => loaded.tilesUrl

/** Diagonal hatch for missing data, in --ink-muted at low opacity (style.md). */
function hatchImage(size = 8): ImageData {
  const data = new Uint8ClampedArray(size * size * 4)
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      if ((x + y) % size === 0 || (x + y) % size === size - 1) {
        data.set([69, 70, 71, 110], (y * size + x) * 4)
      }
    }
  }
  return new ImageData(data, size, size)
}

/**
 * How strongly data is drawn until the reader changes it. Never whole, so the streets,
 * parks and buildings behind stay in sight; areas cover more than lines, so they are lighter.
 */
export const defaultOpacity = ({ layer }: Pick<LoadedLayer, 'layer'>) =>
  layer.geometry === 'polygon' || layer.geometry === 'raster' ? 0.65 : 0.85

/** The most a reader can ask for: the place behind never disappears. */
export const MAX_OPACITY = 0.95

/** Paint properties that carry the opacity, by kind of drawn layer. */
const OPACITY: Partial<Record<LayerSpecification['type'], string[]>> = {
  fill: ['fill-opacity'],
  line: ['line-opacity'],
  circle: ['circle-opacity', 'circle-stroke-opacity'],
  'color-relief': ['color-relief-opacity'],
}

const specsByKey = new WeakMap<MapLibreMap, Map<string, LayerSpecification[]>>()

export function addEtapasLayers(map: MapLibreMap, layers: LayerWithStats[], beforeId?: string) {
  if (!map.hasImage(HATCH)) map.addImage(HATCH, hatchImage(), { pixelRatio: 1 })
  const registry = specsByKey.get(map) ?? new Map<string, LayerSpecification[]>()
  specsByKey.set(map, registry)
  // Layers come in more than one go: each goes under the ones that belong above it.
  const ordered = byGroup(layers)
  for (const [i, loaded] of ordered.entries()) {
    const { key, layer, tilesUrl, stats } = loaded
    if (registry.has(key)) continue
    const id = sourceOf(loaded)
    const source = { url: `pmtiles://${tilesUrl}`, attribution: layer.attribution }
    if (!map.getSource(id)) {
      map.addSource(
        id,
        layer.geometry === 'raster'
          ? { ...source, type: 'raster-dem', tileSize: 256, ...RAW_ENCODING }
          : { ...source, type: 'vector' },
      )
    }
    const specs = layerSpecs(key, layer, stats, id)
    const above = ordered.slice(i + 1).flatMap((l) => layerIds(map, l.key))[0] ?? beforeId
    for (const spec of specs) {
      map.addLayer(
        { ...spec, layout: { ...spec.layout, visibility: 'none' } } as LayerSpecification,
        above,
      )
    }
    registry.set(key, specs)
  }
}

/** Ids of the drawn layers of one etapas layer that are on the map. */
export function layerIds(map: MapLibreMap, key: string): string[] {
  return (specsByKey.get(map)?.get(key) ?? []).map((s) => s.id).filter((id) => map.getLayer(id))
}

/** Fade the data, or hide it with 0. Hidden data can still be picked. Context outlines stay. */
export function applyOpacity(map: MapLibreMap, layers: LayerWithStats[], opacity: number | null) {
  for (const loaded of layers) {
    if (isOverlay(loaded.layer)) continue
    for (const { id, type } of specsByKey.get(map)?.get(loaded.key) ?? []) {
      if (!map.getLayer(id)) continue
      for (const property of OPACITY[type] ?? []) {
        map.setPaintProperty(id, property as 'line-opacity', opacity ?? defaultOpacity(loaded))
      }
    }
  }
}

export function applyLayerState(map: MapLibreMap, visible: Set<string>) {
  for (const [key, specs] of specsByKey.get(map) ?? []) {
    for (const spec of specs) {
      if (!map.getLayer(spec.id)) continue
      map.setLayoutProperty(spec.id, 'visibility', visible.has(key) ? 'visible' : 'none')
    }
  }
}
