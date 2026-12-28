// The answers for one place: the nearest street, gathered from every street layer by
// segment_id, and the areas that contain the point. No layer is named here (CLAUDE.md hard rule 1).
import { valueOf } from '../etapas/raster.ts'
import { sequentialClasses } from '../etapas/style.ts'
import type { Text } from '../etapas/types.ts'
import { basemapUrls } from '../map/basemap.ts'
import type { LayerWithStats } from '../map/etapasLayers.ts'
import { siteRoot } from '../map/siteRoot.ts'
import { type Entry, buildEntries } from '../panels/entries.ts'
import { type LngLat, angleBetween, contains, linesOf, nearestOnLines } from './geo.ts'
import { type Position, positionOf } from './position.ts'
import { type TileFeature, featuresAround, pixelAt } from './tiles.ts'

export const SEGMENT_ID = 'segment_id'

/** A click further than this from any street picks nothing. */
export const MAX_PICK_METRES = 150
/** A basemap road names the street only if it lies on it and runs the same way. */
const NAME_METRES = 12
const NAME_DEGREES = 25

/** Producers mark the area they study with this field; a street where it is false is only context. */
const STUDIED = 'urbano'

export interface Reading {
  loaded: LayerWithStats
  /** null: published without a value here, or not published for this street. Never zero. */
  value: number | string | boolean | null
  /** The street is grey context in this layer (style.muted). */
  muted: boolean
  /** The street lies outside the area studied, as opposed to grey for another reason. */
  outside: boolean
  range?: { low: number; high: number }
  /** The value under the layer's other assumption (`versus`). */
  versus?: number
  /** The value of a second field, given beside the main one (`beside`). */
  beside?: number
  /** Remarks that apply to this place (`notes`). */
  notes: Text[]
  position: Position | null
  /** Colour of the value on the map. */
  colour?: string
}

export interface Measure {
  entry: Entry
  readings: Reading[]
}

export interface Place {
  /** The nearest street, if one is close; `point` is the picked point moved onto it. */
  street: { id: string; name: string | null; point: LngLat } | null
  measures: Measure[]
  /** Keys of the layers looked at. */
  read: Set<string>
  /** Layers whose file could not be read; the card says so. */
  failed: string[]
}

/** Layers that describe streets and can be joined by segment_id. */
export const isStreetLayer = ({ layer }: Pick<LayerWithStats, 'layer'>) =>
  layer.level === 'segmento' && layer.fields.includes(SEGMENT_ID)

const blank = (v: unknown) => v === undefined || v === null || (typeof v === 'string' && !v.trim())

/** One layer's reading from the properties of the street's feature, or from none. */
export function readingOf(
  loaded: LayerWithStats,
  properties: Record<string, unknown> | undefined,
): Reading {
  const { layer, stats } = loaded
  const { field, muted } = layer.style
  const raw = properties?.[field]
  const value = blank(raw) ? null : (raw as number | string | boolean)
  const isMuted = Boolean(muted && properties && properties[muted.field] === muted.value)
  const notes = (layer.notes ?? []).filter(({ field: flag, values }) =>
    values ? values.includes(String(properties?.[flag])) : properties?.[flag] === true,
  )
  const reading: Reading = {
    loaded,
    value,
    muted: isMuted,
    outside: isMuted && muted?.field === STUDIED,
    // A remark on an empty street matters when it says why the emptiness is in doubt.
    notes: notes.filter((n) => value !== null || n.empty).map((n) => n.label),
    position: null,
  }
  const second = loaded.beside && properties?.[loaded.beside.field]
  if (typeof second === 'number') reading.beside = second
  if (typeof value !== 'number') return reading
  const [low, high] = layer.range
    ? [properties?.[layer.range.low], properties?.[layer.range.high]]
    : []
  if (typeof low === 'number' && typeof high === 'number') reading.range = { low, high }
  const other = layer.versus && properties?.[layer.versus.field]
  if (typeof other === 'number') reading.versus = other
  if (isMuted) return reading
  reading.position = positionOf(value, layer, stats)
  const classes = layer.style.kind === 'sequential' ? sequentialClasses(layer, stats) : null
  if (classes) {
    const index = classes.starts.findLastIndex((start) => value >= start)
    reading.colour = classes.colours[Math.max(0, index)]
  }
  return reading
}

/** The street nearest to a point among a tile's features. */
export function nearestStreet(point: LngLat, features: TileFeature[]) {
  let best: { id: string; distance: number; point: LngLat; bearing: number } | null = null
  for (const { properties, geometry } of features) {
    const id = properties[SEGMENT_ID]
    if (blank(id)) continue
    const near = nearestOnLines(point, linesOf(geometry))
    if (near && (!best || near.distance < best.distance)) best = { ...near, id: String(id) }
  }
  return best
}

/** The basemap's name for the street, only when a named road clearly is that street. */
export function roadName(point: LngLat, bearing: number, roads: TileFeature[]): string | null {
  let best: { name: string; distance: number } | null = null
  for (const { properties, geometry } of roads) {
    const name = properties.name
    if (typeof name !== 'string' || !name.trim()) continue
    const near = nearestOnLines(point, linesOf(geometry))
    if (!near || near.distance > NAME_METRES) continue
    if (angleBetween(near.bearing, bearing) > NAME_DEGREES) continue
    if (!best || near.distance < best.distance) best = { name, distance: near.distance }
  }
  return best?.name ?? null
}

/** Layers on another network have other ids: keep those that share the first layer's network. */
export function sameNetwork(layers: LayerWithStats[], reference: LayerWithStats) {
  const version = reference.layer.network_version
  return layers.filter(
    ({ layer }) => !version || !layer.network_version || layer.network_version === version,
  )
}

/** Layers that describe an area around the point: blocks, planning zones, image pixels. */
export const isAreaLayer = ({ layer }: Pick<LayerWithStats, 'layer'>) =>
  (layer.geometry === 'polygon' && layer.style.kind !== 'outline') || layer.geometry === 'raster'

const layerAround = ({ tilesUrl, layer }: LayerWithStats, at: LngLat) =>
  featuresAround(tilesUrl, layer.source_layer ?? layer.id, at)

const roadsAround = (at: LngLat) =>
  featuresAround(basemapUrls(siteRoot()).tiles.replace('pmtiles://', ''), 'roads', at)

export interface StreetName {
  name: string | null
  /** The planning area it lies in, when a layer names its areas. */
  zone: string | null
}

/** Field in which area layers publish the name of the area. */
const AREA_NAME = 'nombre'

/** What to call a street known by its id and a point on it. Missing names are null. */
export async function streetName(
  point: LngLat,
  id: string,
  all: LayerWithStats[],
): Promise<StreetName> {
  const streets = all.find(isStreetLayer)
  const areas = all.find((l) => isAreaLayer(l) && l.layer.fields.includes(AREA_NAME))
  const none = () => []
  const [lines, roads, zones] = await Promise.all([
    streets ? layerAround(streets, point).catch(none) : [],
    roadsAround(point).catch(none),
    areas ? layerAround(areas, point).catch(none) : [],
  ])
  const own = lines.filter((f) => String(f.properties[SEGMENT_ID]) === id)
  const nearest = nearestStreet(point, own)
  const zone = zones.find((f) => contains(point, f.geometry))?.properties[AREA_NAME]
  return {
    name: nearest && roadName(nearest.point, nearest.bearing, roads),
    zone: typeof zone === 'string' ? zone : null,
  }
}

/**
 * Everything published about a point: the nearest street and the areas that contain it.
 * null when there is neither. `preferred` is the layer on screen: its network decides
 * which street is meant.
 */
export async function loadPlace(
  point: LngLat,
  all: LayerWithStats[],
  preferred?: string | null,
): Promise<Place | null> {
  const failed: string[] = []
  const readings = new Map<string, Reading>()
  /** Read one layer; a file that cannot be read is reported, never shown as missing data. */
  const read = async (l: LayerWithStats, at: LngLat, own: (f: TileFeature) => boolean) => {
    try {
      const feature = (await layerAround(l, at)).find(own)
      if (feature || isStreetLayer(l)) readings.set(l.key, readingOf(l, feature?.properties))
    } catch (error) {
      console.error(`Could not read ${l.key}`, error)
      failed.push(l.key)
    }
  }

  const readPixel = async (l: LayerWithStats) => {
    try {
      const pixel = l.layer.encoding && (await pixelAt(l.tilesUrl, point))
      const value = pixel && valueOf(...pixel, l.layer.encoding!)
      readings.set(l.key, readingOf(l, { [l.layer.style.field]: value }))
    } catch (error) {
      console.error(`Could not read ${l.key}`, error)
      failed.push(l.key)
    }
  }

  const own = all.filter((l) => !l.variantOf)
  const streets = own.filter(isStreetLayer)
  const areas = own.filter(isAreaLayer)
  const reference = streets.find((l) => l.key === preferred) ?? streets[0]
  const nearest = reference ? nearestStreet(point, await layerAround(reference, point)) : null
  const picked = nearest && nearest.distance <= MAX_PICK_METRES ? nearest : null

  const [name] = await Promise.all([
    picked &&
      roadsAround(picked.point)
        .then((roads) => roadName(picked.point, picked.bearing, roads))
        .catch(() => null), // The card works without a name.
    ...(picked
      ? sameNetwork(streets, reference).map((l) =>
          read(l, picked.point, (f) => String(f.properties[SEGMENT_ID]) === picked.id),
        )
      : []),
    ...areas.map((l) =>
      l.layer.geometry === 'raster'
        ? readPixel(l)
        : read(l, point, (f) => contains(point, f.geometry)),
    ),
  ])
  if (!readings.size && !failed.length) return null

  const measures = buildEntries(all)
    .map((entry) => ({
      entry,
      readings: entry.members.flatMap((m) => readings.get(m.key) ?? []),
    }))
    .filter((m) => m.readings.length > 0)
  return {
    street: picked && { id: picked.id, name: name ?? null, point: picked.point },
    measures,
    read: new Set(all.map((l) => l.key)),
    failed,
  }
}
