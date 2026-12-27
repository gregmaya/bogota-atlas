// The two parts of the atlas (ADR-0017): Datos shows each dataset as published beside the same
// data on the streets; Hallazgos crosses several of them. Which layers belong together is
// content (src/content/parts.json), so a new layer needs no code. A layer that no dataset
// names still appears, as a dataset of its own.
import parts from '../content/parts.json'
import type { Group, LoadedLayer, Text } from '../etapas/types.ts'
import { type Entry, isOverlay, sectionOf } from './entries.ts'

export type Part = 'data' | 'insights'

export interface Dataset {
  id: string
  group: Group
  title: Text
  /** As the official source publishes it. */
  raw: Entry[]
  /** Calculated on the way to the streets, e.g. blocks brought up to this year. */
  between: Entry[]
  /** The same data, one value per street. */
  streets: Entry[]
  /** How it gets from `raw` to `streets`. */
  jump?: Text
  /** Why there is no street version. */
  only?: Text
  /** Why the original is not drawn. */
  hidden?: Text
}

export interface Insight {
  entry: Entry
  featured: boolean
  theme: string
  /** The datasets it crosses. */
  uses: Dataset[]
  how?: Text
}

interface DatasetContent {
  id: string
  group: string
  title: Text
  raw: string[]
  between?: string[]
  streets: string[]
  jump?: Text
  only?: Text
  hidden?: Text
}

interface InsightContent {
  id: string
  uses: string[]
  featured?: boolean
  theme?: string
  how: Text
}

/** A chapter of Hallazgos. */
export interface Theme {
  id: string
  title: Text
}

const CONTENT = parts as {
  datasets: DatasetContent[]
  insights: InsightContent[]
  themes: Theme[]
}
export const THEMES = CONTENT.themes
/** Where an insight goes until somebody gives it a theme. */
const OTHER = 'otros'

/** Datasets with at least one layer in this build, in reading order. */
export function datasetsOf(entries: Entry[], content = CONTENT.datasets): Dataset[] {
  const data = entries.filter((e) => !isOverlay(e) && sectionOf(e) === 'data')
  const find = (ids: string[] = []) => ids.flatMap((id) => data.filter((e) => e.id === id))
  const placed = content.map((c) => ({
    ...c,
    group: c.group as Group,
    raw: find(c.raw),
    between: find(c.between),
    streets: find(c.streets),
  }))
  const known = new Set(placed.flatMap((d) => itemsOf(d)).map((e) => e.id))
  const rest = data
    .filter((e) => !known.has(e.id))
    .map((e) => {
      const onStreets = e.members[0].layer.level === 'segmento'
      return {
        id: e.id,
        group: e.group,
        title: e.title,
        raw: onStreets ? [] : [e],
        between: [],
        streets: onStreets ? [e] : [],
      }
    })
  return [...placed, ...rest].filter((d) => itemsOf(d).length > 0)
}

export function insightsOf(
  entries: Entry[],
  datasets: Dataset[],
  content = CONTENT.insights,
): Insight[] {
  const found = entries.filter((e) => !isOverlay(e) && sectionOf(e) === 'insights')
  const place = (e: Entry) => {
    const at = content.findIndex((c) => c.id === e.id)
    return at < 0 ? content.length : at
  }
  return found
    .sort((a, b) => place(a) - place(b))
    .map((entry) => {
      const about = content.find((c) => c.id === entry.id)
      return {
        entry,
        featured: about?.featured ?? false,
        theme: about?.theme ?? OTHER,
        uses: datasets.filter((d) => about?.uses.includes(d.id)),
        how: about?.how,
      }
    })
}

export const itemsOf = (d: Dataset): Entry[] => [...d.raw, ...d.between, ...d.streets]

export const hasLayer = (entry: Entry, key: string | null) =>
  entry.members.some((m) => m.key === key) || entry.variants.some((m) => m.key === key)

/** What to show first of a series: the latest year, or the shortest radius (years carry no unit). */
export const latest = (entry: Entry): LoadedLayer =>
  entry.parameter?.unit ? entry.members[0] : entry.members.at(-1)!

/** The original on the left and the streets on the right, when a dataset has both. */
export function jumpOf(d: Dataset): { raw: string; streets: string } | null {
  if (!d.raw.length || !d.streets.length) return null
  return { raw: latest(d.raw[0]).key, streets: latest(d.streets[0]).key }
}

export const partOf = (key: string | null, entries: Entry[]): Part => {
  const entry = entries.find((e) => hasLayer(e, key))
  return entry ? sectionOf(entry) : 'data'
}
