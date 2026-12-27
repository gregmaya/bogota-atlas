// Shape of etapas.json (schema/etapas.schema.json), as the app uses it.

export interface Text {
  es: string
  en: string
}

/** Panel groups in draw and list order; context outlines always last, on top. */
export const GROUPS = [
  'poblacion',
  'terreno',
  'ambiente',
  'usos',
  'forma_urbana',
  'transporte',
  'red_vial',
  'analisis',
  'context',
] as const
export type Group = (typeof GROUPS)[number]

/** How the values came to be (contract-notes item 9). */
export type Status = 'measured' | 'modelled' | 'estimated' | 'scenario'

/** What a layer means in everyday words (contract-notes item 8). */
export interface Plain {
  title: Text
  about: Text
  caution?: Text
  /** What the series parameter means, e.g. how far a radius reaches. */
  parameter?: Text
  headline?: 'value' | 'position'
}

export interface Note {
  field: string
  /** Only in the atlas's own content (src/content/remarks.json). */
  values?: string[]
  /** Also shown where the street has no value, because it says why that is in doubt. */
  empty?: boolean
  label: Text
  /** Drawn on the map too. */
  mark?: boolean
}

export interface EtapasLayer {
  id: string
  title: Text
  description: Text
  method: Text
  review: Text
  group: Group
  stage: string
  sources: string[]
  level: string
  public: boolean
  fields: string[]
  style: {
    field: string
    kind: 'sequential' | 'categorical' | 'outline'
    dash?: boolean
    breaks?: number[]
    /** How the producer made the breaks (contract-notes item 7). */
    breaks_method?: 'quantile' | 'log' | 'equal'
    /** Sequential: 'harm' when more is worse (contract-notes item 18). */
    ramp?: 'harm'
    /** Sequential: the value that separates two sides, e.g. cooler and hotter than usual (item 18). */
    middle?: number
    /** With `middle`: which side is better, where a source says so (ADR-0019). Colours the two sides. */
    good?: 'low' | 'high'
    /** Categorical: the words for each value, in legend order (contract-notes item 13). */
    labels?: Record<string, Text>
    /** Features where field equals value are context: drawn grey (contract-notes item 7). */
    muted?: { field: string; value: boolean | string | number; label: Text }
  }
  unit?: Text
  /** Optional: one panel entry for several layers (contract-notes item 6). */
  series?: { id: string; title: Text }
  parameter?: { label: Text; value: number; unit?: string }
  subtitle?: Text
  plain?: Plain
  status?: Status
  /** Fields with the likely low and high value of style.field (contract-notes item 9). */
  range?: { low: string; high: string; kind?: 'likely' | 'possible' }
  /** The same measure under another assumption, in another field (contract-notes item 15). `own` names the layer's own assumption. */
  versus?: { field: string; label: Text; own: Text }
  /** Remarks for features whose boolean field is true (contract-notes item 16), or holds one of `values`. */
  notes?: Note[]
  /** Evenly spaced percentiles, minimum to maximum (contract-notes item 10). */
  distribution?: { percentiles: number[] }
  /** Year or years the values describe (contract-notes item 11). */
  period?: { start: number; end?: number }
  /** Network whose segment_id the layer uses (contract-notes item 12). */
  network_version?: string
  minzoom: number
  maxzoom: number
  file: string
  /** Name of the layer inside the file when several layers share it (contract-notes item 17). */
  source_layer?: string
  geometry: 'polygon' | 'line' | 'point' | 'raster'
  /** Raster only: how a pixel holds a value (contract-notes item 14). */
  encoding?: { scale: number; offset: number; pixel_metres?: number }
  field_types: Record<string, 'string' | 'number' | 'boolean'>
  bounds: [number, number, number, number]
  vigencia: Record<string, string | null>
  attribution: string
}

/** A value that parts better from worse, and who says so (src/content/thresholds.json). */
export interface Threshold {
  middle: number
  good: 'low' | 'high'
  /** Classes that include `middle`, when the producer's do not. */
  breaks?: number[]
  why: Text
  /** Page where the value is published; without one, `why` says where it comes from. */
  source?: string
}

export interface EtapasFile {
  schema_version: string
  producer: string
  created: string
  commit: string
  layers: EtapasLayer[]
}

/** A layer with where it came from: keyed producer/id (ADR-0006). */
export type Channel = 'release' | 'preview' | 'dev' | 'local' | 'fixture'

export interface LoadedLayer {
  key: string
  producer: string
  /** Where the file came from; only 'release' shows outside Etapas (ADR-0008). */
  channel: Channel
  /** Release tag the layer came from (v1.1.0, dev-…), or local / fixture. */
  tag?: string
  layer: EtapasLayer
  /** Set on the `versus` view of a layer: the key of that layer. */
  variantOf?: string
  /** Why the colours turn where they do. */
  threshold?: Threshold
  /** Another field of the same file, given as a second line on the street card. */
  beside?: { field: string; label: Text }
  /** Absolute URL of the layer's PMTiles file. */
  tilesUrl: string
}

/** What the tiles say about the styled field (GDAL tilestats in the PMTiles metadata). */
export interface FieldStats {
  min?: number
  max?: number
  /** Distinct values, complete only when the file has few of them. */
  values?: (string | number)[]
}
