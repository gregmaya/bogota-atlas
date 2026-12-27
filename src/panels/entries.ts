// What the layer panel lists. Layers that share a series (contract-notes item 6)
// become one entry whose members differ by parameter (e.g. radius); every other
// layer is an entry of its own. Built from etapas.json alone (hard rule 1).
import { plainOf } from '../etapas/plain.ts'
import type { Channel, Group, LoadedLayer, Text } from '../etapas/types.ts'
import type { Lang } from '../map/basemap.ts'

export interface Entry {
  /** producer/series id, or the layer key for a single layer. */
  id: string
  group: Group
  title: Text
  subtitle?: Text
  channel: Channel
  /** Layers of the entry, ordered by parameter value; one for a single layer. */
  members: LoadedLayer[]
  /** The members' `versus` views, offered only for comparison. */
  variants: LoadedLayer[]
  /** Label and unit of the parameter, for series only. */
  parameter?: { label: Text; unit?: string }
}

export function buildEntries(layers: LoadedLayer[]): Entry[] {
  const entries: Entry[] = []
  const bySeries = new Map<string, Entry>()
  for (const loaded of layers.filter((l) => !l.variantOf)) {
    const { layer, producer, channel, key } = loaded
    if (layer.series && layer.parameter) {
      const id = `${producer}/${layer.series.id}`
      const existing = bySeries.get(id)
      if (existing) {
        existing.members.push(loaded)
        continue
      }
      const entry: Entry = {
        id,
        group: layer.group,
        title: layer.series.title,
        subtitle: layer.subtitle,
        channel,
        members: [loaded],
        variants: [],
        parameter: { label: layer.parameter.label, unit: layer.parameter.unit },
      }
      bySeries.set(id, entry)
      entries.push(entry)
    } else {
      entries.push({
        id: key,
        group: layer.group,
        title: layer.title,
        subtitle: layer.subtitle,
        channel,
        members: [loaded],
        variants: [],
      })
    }
  }
  for (const entry of bySeries.values()) {
    entry.members.sort((a, b) => (a.layer.parameter?.value ?? 0) - (b.layer.parameter?.value ?? 0))
  }
  for (const variant of layers.filter((l) => l.variantOf)) {
    entries.find((e) => e.members.some((m) => m.key === variant.variantOf))?.variants.push(variant)
  }
  return entries
}

/** Context layers are overlays; every other group is one-at-a-time. */
export const isOverlay = (entry: Pick<Entry, 'group'>) => entry.group === 'context'

/** Combined analysis is an insight; everything else is data. */
export const sectionOf = (entry: Pick<Entry, 'group'>) =>
  entry.group === 'analisis' ? 'insights' : 'data'

/**
 * What to compare with first: the same measure under its other assumption, the far end of the same series (last year or widest
 * radius, or the first when the last is on screen), else the next question.
 */
export function defaultCompare(entries: Entry[], active: string | null): string | null {
  const index = entries.findIndex((e) => e.members.some((m) => m.key === active))
  if (index < 0) return null
  const { members, variants } = entries[index]
  const variant = variants.find((v) => v.variantOf === active)
  if (variant) return variant.key
  if (members.length > 1) {
    const last = members[members.length - 1].key
    return last === active ? members[0].key : last
  }
  const next = entries[(index + 1) % entries.length]
  return next === entries[index] ? null : next.members[0].key
}

/** What a layer is called: data by its technical name, an insight by its question. */
export function titleOf(loaded: LoadedLayer): Text {
  const { layer } = loaded
  const technical = layer.series?.title ?? layer.title
  if (sectionOf(layer) === 'data') return loaded.variantOf ? layer.title : technical
  return plainOf(loaded)?.title ?? technical
}

/** The title with its radius or year: "Intermediación angular 5 km". */
export function layerName(lang: Lang, loaded: LoadedLayer): string {
  const { layer } = loaded
  const title = titleOf(loaded)[lang]
  return layer.series && layer.parameter
    ? `${title} ${formatParameter(layer.parameter.value, layer.parameter.unit)}`
    : title
}

/** A parameter value for a label: metres from 1000 up read as km (2000 m → 2 km). */
export function formatParameter(value: number, unit?: string): string {
  if (unit === 'm' && value >= 1000) return `${value / 1000}\u00a0km`
  return unit ? `${value}\u00a0${unit}` : String(value)
}

/**
 * The member to show when an entry is picked: the one with the same parameter
 * value as the current layer if there is one (keep the radius when switching
 * measure), otherwise the first.
 */
export function memberFor(entry: Entry, current?: LoadedLayer): LoadedLayer {
  const value = current?.layer.parameter?.value
  return (
    entry.members.find((m) => value !== undefined && m.layer.parameter?.value === value) ??
    entry.members[0]
  )
}
