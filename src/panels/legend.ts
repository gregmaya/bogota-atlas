// What the legend shows for one layer, from its style hint and the tile stats
// alone (CLAUDE.md hard rule 1). Pure, so it is easy to test; Legend.tsx draws it.
import { CATEGORICAL, INK_MUTED } from '../etapas/ramps.ts'
import { categories, isRating, sequentialClasses } from '../etapas/style.ts'
import type { EtapasLayer, FieldStats, Text } from '../etapas/types.ts'

export interface LegendClass {
  colour: string
  from: number
  /** Start of the next class; absent for the last, open-ended class. */
  to?: number
}

interface Common {
  title: Text
  /** e.g. "800 m", for a layer that is one member of a series. */
  parameter?: { value: number; unit?: string }
  geometry: EtapasLayer['geometry']
  /** Label of the grey context features, when the layer has style.muted. */
  muted?: Text
  /** Labels of the notes that are drawn on the map. */
  marks: Text[]
}

export type Legend =
  | (Common & {
      kind: 'sequential'
      classes: LegendClass[]
      fromProducer: boolean
      /** Each class is one whole number of a rating. */
      rating: boolean
      method?: NonNullable<EtapasLayer['style']['breaks_method']>
    })
  | (Common & {
      kind: 'categorical'
      items: { colour: string; value: string | number; label?: Text }[]
    })

const isMutedValue = ({ style }: EtapasLayer, value: string | number) =>
  style.muted?.field === style.field && style.muted.value === value

export function legendFor(layer: EtapasLayer, stats: FieldStats): Legend | null {
  const common: Common = {
    title: layer.series?.title ?? layer.title,
    parameter: layer.series && layer.parameter ? layer.parameter : undefined,
    geometry: layer.geometry,
    muted: layer.style.muted?.label,
    marks: (layer.notes ?? []).filter((n) => n.mark).map((n) => n.label),
  }
  if (layer.style.kind === 'sequential') {
    const classes = sequentialClasses(layer, stats)
    if (!classes) return null
    return {
      ...common,
      kind: 'sequential',
      fromProducer: classes.fromProducer,
      rating: isRating(layer, stats),
      method: classes.fromProducer ? layer.style.breaks_method : undefined,
      classes: classes.starts.map((from, i) => ({
        colour: classes.colours[i],
        from,
        to: classes.starts[i + 1],
      })),
    }
  }
  if (layer.style.kind === 'categorical') {
    const values = categories(stats, layer)
    if (!values.length) return null
    return {
      ...common,
      kind: 'categorical',
      // Same order and fold-over as the map (style.ts).
      // A category drawn as grey context is listed once, as context.
      items: values
        .map((value, i) => ({
          value,
          label: layer.style.labels?.[String(value)],
          colour: CATEGORICAL[i] ?? INK_MUTED,
        }))
        .filter(({ value }) => !isMutedValue(layer, value)),
    }
  }
  return null
}
