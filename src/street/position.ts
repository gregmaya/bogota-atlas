// Where a value stands among all the streets of its layer, from what the producer
// publishes and nothing else (CLAUDE.md hard rule 6).
import { isRating, sequentialClasses } from '../etapas/style.ts'
import type { EtapasLayer, FieldStats } from '../etapas/types.ts'

export type Position =
  /** Higher than at least `share` (0 to 1) of the streets; `step` is the precision. */
  | { kind: 'share'; share: number; step: number }
  /** Class `index` of `count` on the map's scale, from 1. Says nothing about how many streets are below. */
  | { kind: 'class'; index: number; count: number }

export function positionOf(value: number, layer: EtapasLayer, stats: FieldStats): Position | null {
  // Place 3 of 6 on a rating is the whole answer; "higher than most" would rank people's homes.
  if (isRating(layer, stats)) return null
  const percentiles = layer.distribution?.percentiles
  if (percentiles) {
    // Strictly below: with many ties (e.g. zeros) an equal value is not "higher than".
    const step = 1 / (percentiles.length - 1)
    const below = percentiles.findLastIndex((p) => p < value)
    // Many streets share the lowest value (e.g. no shops), so "among the lowest 5%" would be false.
    if (below < 0 && percentiles[1] <= value) return null
    return { kind: 'share', share: Math.max(0, below) * step, step }
  }
  const classes = sequentialClasses(layer, stats)
  if (layer.style.kind !== 'sequential' || !classes) return null
  const count = classes.starts.length
  const index = Math.max(
    0,
    classes.starts.findLastIndex((start) => value >= start),
  )
  // Quantile classes hold equal numbers of streets, so the class is also a share.
  if (classes.fromProducer && layer.style.breaks_method === 'quantile') {
    return { kind: 'share', share: index / count, step: 1 / count }
  }
  return { kind: 'class', index: index + 1, count }
}

/** Bar length for a position, 0 to 1: never empty, so the lowest class still shows. */
export function fill(position: Position): number {
  return position.kind === 'share'
    ? Math.min(1, position.share + position.step)
    : position.index / position.count
}
