// Etapas layers on the map, between the basemap and its labels (ADR-0007).
// Every layer is added once, hidden; visibility follows app state.
import type { LayerSpecification, Map as MapLibreMap } from 'maplibre-gl'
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

const specsByKey = new WeakMap<MapLibreMap, Map<string, LayerSpecification[]>>()

export function addEtapasLayers(map: MapLibreMap, layers: LayerWithStats[], beforeId?: string) {
  if (!map.hasImage(HATCH)) map.addImage(HATCH, hatchImage(), { pixelRatio: 1 })
  const registry = specsByKey.get(map) ?? new Map<string, LayerSpecification[]>()
  specsByKey.set(map, registry)
  for (const loaded of byGroup(layers)) {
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
    for (const spec of specs) {
      map.addLayer(
        { ...spec, layout: { ...spec.layout, visibility: 'none' } } as LayerSpecification,
        beforeId,
      )
    }
    registry.set(key, specs)
  }
}

/** Ids of the drawn layers of one etapas layer that are on the map. */
export function layerIds(map: MapLibreMap, key: string): string[] {
  return (specsByKey.get(map)?.get(key) ?? []).map((s) => s.id).filter((id) => map.getLayer(id))
}

export function applyLayerState(map: MapLibreMap, visible: Set<string>) {
  for (const [key, specs] of specsByKey.get(map) ?? []) {
    for (const spec of specs) {
      if (!map.getLayer(spec.id)) continue
      map.setLayoutProperty(spec.id, 'visibility', visible.has(key) ? 'visible' : 'none')
    }
  }
}
