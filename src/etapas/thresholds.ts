// Colours that turn at a value somebody has published: a limit, a goal, a walking distance
// (ADR-0019). Content by layer or series id, as producers do not publish these yet.
import content from '../content/thresholds.json'
import remarks from '../content/remarks.json'
import type { LoadedLayer, Note, Threshold } from './types.ts'

const THRESHOLDS = content as Record<string, Threshold>

export function withThreshold(loaded: LoadedLayer, all = THRESHOLDS): LoadedLayer {
  const { layer, producer, key } = loaded
  const threshold = all[layer.series ? `${producer}/${layer.series.id}` : key]
  if (!threshold || layer.style.kind !== 'sequential') return loaded
  const { middle, good, breaks } = threshold
  // Classes of our own are no longer the producer's quantiles.
  const own = breaks && { breaks, breaks_method: undefined }
  return {
    ...loaded,
    threshold,
    layer: { ...layer, style: { ...layer.style, ...own, middle, good } },
  }
}

const REMARKS = remarks as Record<string, { notes?: Note[]; beside?: LoadedLayer['beside'] }>

/** What a producer's fields support but its layer list does not declare: remarks, and a second value. */
export function withRemarks(loaded: LoadedLayer, all = REMARKS): LoadedLayer {
  const { layer, key } = loaded
  const { notes = [], beside } = all[key] ?? {}
  // An older file without the field has nothing to remark on.
  const own = notes.filter((n) => layer.fields.includes(n.field))
  if (!own.length && !beside) return loaded
  return { ...loaded, beside, layer: { ...layer, notes: [...(layer.notes ?? []), ...own] } }
}
