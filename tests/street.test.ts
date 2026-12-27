import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { checkEtapas } from '../scripts/check-etapas.ts'
import plainTexts from '../src/content/plain.json'
import { GROUP_RAMPS, sequentialRamp } from '../src/etapas/ramps.ts'
import { type EtapasLayer, GROUPS } from '../src/etapas/types.ts'
import { withVariant } from '../src/etapas/load.ts'
import { layerSpecs } from '../src/etapas/style.ts'
import es from '../src/i18n/es.json'
import type { LayerWithStats } from '../src/map/etapasLayers.ts'
import { panToClear } from '../src/map/reveal.ts'
import { buildEntries, defaultCompare } from '../src/panels/entries.ts'
import { pointFromSearch } from '../src/state/url.ts'
import { angleBetween, contains, nearestOnLines, pixelInTile, tileAt } from '../src/street/geo.ts'
import { fill, positionOf } from '../src/street/position.ts'
import { nearestStreet, readingOf, roadName, sameNetwork } from '../src/street/profile.ts'
import { formatNumber, periodLabel, positionLabel, positionSentence } from '../src/street/words.ts'

const file = JSON.parse(
  readFileSync(new URL('fixtures/bogota-syntax/etapas.json', import.meta.url), 'utf8'),
)
const closeness = file.layers[0] as EtapasLayer
const loaded = (layer: EtapasLayer): LayerWithStats => ({
  key: `bogota-syntax/${layer.id}`,
  producer: 'bogota-syntax',
  channel: 'fixture',
  layer,
  tilesUrl: '',
  stats: {},
})
/** A layer with four classes of 25 % each, from 0. */
const quarters = (method: 'quantile' | 'log' = 'quantile'): EtapasLayer => ({
  ...closeness,
  style: { field: 'v', kind: 'sequential', breaks: [0, 10, 20, 30], breaks_method: method },
})
const street = (id: string, coordinates: number[][], more = {}) => ({
  properties: { segment_id: id, ...more },
  geometry: { type: 'LineString' as const, coordinates },
})

describe('position among streets', () => {
  it('reads a share from quantile classes', () => {
    expect(positionOf(20, quarters(), {})).toEqual({ kind: 'share', share: 0.5, step: 0.25 })
  })

  it('claims only a class, never a share, on a log scale', () => {
    expect(positionOf(25, quarters('log'), {})).toEqual({ kind: 'class', index: 3, count: 4 })
  })

  it('gives no rank to a value that many streets tie at, nor calls it higher than its equals', () => {
    const layer = { ...quarters('log'), distribution: { percentiles: [0, 0, 0, 5, 9] } }
    expect(positionOf(0, layer, {})).toBeNull()
    expect(positionOf(5, layer, {})).toMatchObject({ share: 0.5 })
    expect(positionOf(100, layer, {})).toMatchObject({ share: 1 })
  })

  it('never draws an empty or overlong bar', () => {
    for (const v of [-1, 0, 15, 30, 999]) {
      const width = fill(positionOf(v, quarters(), {})!)
      expect(width).toBeGreaterThan(0)
      expect(width).toBeLessThanOrEqual(1)
    }
  })
})

describe('sentences', () => {
  const say = (v: number) => positionSentence('es', positionOf(v, quarters(), {})!, 'segmento')
  it('names the lowest and highest class as such', () => {
    expect(say(3)).toContain('25\u00a0% de calles con el valor más bajo')
    expect(say(35)).toContain('25\u00a0% de calles con el valor más alto')
    expect(say(15)).toBe('Supera al menos al 25\u00a0% de las calles con dato.')
  })

  it('rounds down, and the bar label agrees with the sentence', () => {
    const position = { kind: 'share' as const, share: 8 / 12, step: 1 / 12 }
    expect(positionSentence('en', position, 'manzana')).toContain('at least 66% of the blocks')
    expect(positionLabel('es', position)).toBe('> 66 %')
    expect(positionLabel('en', position)).toBe('> 66%')
    expect(positionLabel('es', { ...position, share: 0 })).toBe('< 9 %')
  })

  it('writes numbers and years for each language', () => {
    expect(formatNumber('es', 12345.6)).toBe('12.346')
    expect(formatNumber('en', 12345.6)).toBe('12,346')
    expect(formatNumber('es', 0.12345)).toBe('0,123')
    expect(periodLabel({ start: 2018, end: 2025 })).toBe('2018–2025')
    expect(periodLabel({ start: 2018, end: 2018 })).toBe('2018')
  })
})

describe('readings', () => {
  it('keeps missing data apart from zero', () => {
    const layer = loaded(quarters())
    expect(readingOf(layer, undefined).value).toBeNull()
    expect(readingOf(layer, { v: ' ' }).value).toBeNull()
    expect(readingOf(layer, { v: 0 })).toMatchObject({ value: 0, position: { share: 0 } })
  })

  it('gives context streets a value but no standing', () => {
    const layer = quarters()
    layer.style.muted = { field: 'urbano', value: false, label: { es: 'x', en: 'x' } }
    const reading = readingOf(loaded(layer), { v: 25, urbano: false })
    expect(reading).toMatchObject({ value: 25, muted: true, position: null })
  })

  it('shows a range only when both ends are there', () => {
    const layer = loaded({ ...quarters(), range: { low: 'lo', high: 'hi' } })
    expect(readingOf(layer, { v: 5, lo: 3, hi: 8 }).range).toEqual({ low: 3, high: 8 })
    expect(readingOf(layer, { v: 5, lo: 3 }).range).toBeUndefined()
  })

  it('never joins layers from different networks', () => {
    const v3 = loaded({ ...closeness, network_version: 'v3' })
    const v4 = loaded({ ...closeness, network_version: 'v4' })
    const unknown = loaded(closeness)
    expect(sameNetwork([v3, v4, unknown], v3)).toEqual([v3, unknown])
  })
})

describe('finding the street', () => {
  // Two parallel streets about 111 m apart, running north.
  const west = street('w', [
    [-74.1, 4.6],
    [-74.1, 4.61],
  ])
  const east = street('e', [
    [-74.099, 4.6],
    [-74.099, 4.61],
  ])

  it('picks the nearest and moves the point onto it', () => {
    const found = nearestStreet([-74.0992, 4.605], [west, east])!
    expect(found.id).toBe('e')
    expect(found.point[0]).toBeCloseTo(-74.099, 6)
    expect(found.distance).toBeCloseTo(22.2, 0)
    expect(found.bearing).toBeCloseTo(0, 5)
  })

  it('ignores features without an id, and empty tiles', () => {
    const anonymous = { properties: {}, geometry: west.geometry }
    expect(nearestStreet([-74.1, 4.605], [anonymous])).toBeNull()
    expect(nearestOnLines([-74.1, 4.6], [])).toBeNull()
  })

  it('takes a name only from a road on the same line and in the same direction', () => {
    const same = street(
      '',
      [
        [-74.09901, 4.6],
        [-74.09901, 4.61],
      ],
      { name: 'Carrera 22' },
    )
    const crossing = street(
      '',
      [
        [-74.1, 4.605],
        [-74.09, 4.605],
      ],
      { name: 'Calle 80' },
    )
    expect(roadName([-74.099, 4.605], 0, [crossing, same])).toBe('Carrera 22')
    expect(roadName([-74.099, 4.605], 0, [crossing])).toBeNull()
    expect(roadName([-74.1, 4.607], 0, [same])).toBeNull()
  })

  it('treats 179 and 1 degrees as nearly the same direction', () => {
    expect(angleBetween(179, 1)).toBe(2)
  })

  it('knows whether an area holds a point, holes left out', () => {
    const square = (a: number, b: number) => [
      [a, a],
      [b, a],
      [b, b],
      [a, b],
      [a, a],
    ]
    const ring = { type: 'Polygon' as const, coordinates: [square(0, 10), square(4, 6)] }
    expect(contains([2, 2], ring)).toBe(true)
    expect(contains([5, 5], ring)).toBe(false)
    expect(contains([11, 2], ring)).toBe(false)
    expect(contains([2, 2], { type: 'Point', coordinates: [2, 2] })).toBe(false)
  })

  it('finds the tile that holds a point', () => {
    expect(tileAt([0, 0], 1)).toEqual({ x: 1, y: 1 })
    expect(tileAt([-74.0721, 4.711], 11)).toEqual({ x: 602, y: 997 })
  })

  it('finds the pixel under a point', () => {
    expect(pixelInTile([0, 0], 1, 256)).toEqual([0, 0])
    expect(pixelInTile([-45, 0], 0, 256)).toEqual([96, 128])
  })

  it('reads the point from the URL and rejects anything else', () => {
    expect(pointFromSearch('?at=-74.06,4.67')).toEqual([-74.06, 4.67])
    for (const bad of ['', '?at=', '?at=,', '?at=a,b', '?at=1', '?at=500,4']) {
      expect(pointFromSearch(bad)).toBeNull()
    }
  })
})

describe('plain words and new groups', () => {
  it('has both languages everywhere', () => {
    for (const text of Object.values(plainTexts)) {
      for (const part of [text.title, text.about, text.caution, text.parameter]) {
        expect(part.es.trim() && part.en.trim()).toBeTruthy()
      }
    }
  })

  it('names every group and draws it readably on white', () => {
    const luminance = (hex: string) =>
      [1, 3, 5]
        .map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
        .map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4))
        .reduce((sum, c, i) => sum + c * [0.2126, 0.7152, 0.0722][i], 0)
    for (const group of GROUPS) expect(es).toHaveProperty([`group.${group}`])
    for (const group of Object.keys(GROUP_RAMPS)) {
      const steps = sequentialRamp(group, 7).map(luminance)
      expect(1.05 / (steps[0] + 0.05), group).toBeGreaterThanOrEqual(2)
      expect(steps).toEqual([...steps].sort((a, b) => b - a))
    }
  })
})

describe('contract 1.1', () => {
  const withLayer = (extra: object) => {
    const copy = structuredClone(file)
    Object.assign(copy.layers[0], extra)
    return checkEtapas({ ...copy, schema_version: '1.1' })
  }
  const text = { es: 'a', en: 'b' }

  it('accepts the new optional keys', () => {
    expect(
      withLayer({
        plain: { title: text, about: text, caution: text, parameter: text, headline: 'value' },
        status: 'estimated',
        range: { low: 'boundary_dist_m', high: 'boundary_dist_m' },
        distribution: { percentiles: [0, 0, 4] },
        period: { start: 2018, end: 2025 },
        network_version: 'v3',
      }),
    ).toEqual([])
  })

  it('rejects ranges without fields, falling percentiles and backwards periods', () => {
    expect(withLayer({ range: { low: 'nope', high: 'segment_id' } })).toHaveLength(2)
    expect(withLayer({ distribution: { percentiles: [3, 2, 4] } })).toHaveLength(1)
    expect(withLayer({ period: { start: 2025, end: 2018 } })).toHaveLength(1)
    expect(withLayer({ status: 'guess' })).not.toEqual([])
  })
})

describe('a second assumption, and remarks', () => {
  const text = (es: string) => ({ es, en: es })
  // Alone, without the other radii of its series.
  const { series: _series, parameter: _parameter, ...rest } = closeness
  const base = { ...rest, style: { ...rest.style, breaks: [0, 1, 2] } } as EtapasLayer
  const measured = base.style.field
  const layer = {
    ...base,
    fields: [...base.fields, 'flat', 'doubtful'],
    field_types: { ...base.field_types, flat: 'number' as const, doubtful: 'boolean' as const },
    range: { low: measured, high: measured },
    versus: { field: 'flat', label: text('flat'), own: text('hills') },
    notes: [{ field: 'doubtful', label: text('maybe'), mark: true }],
  }
  const walk = {
    key: 'p/walk',
    producer: 'p',
    channel: 'fixture' as const,
    tilesUrl: 'https://example.test/walk.pmtiles',
    layer,
  }

  it('becomes a layer on the same file and breaks, without the range of the first', () => {
    const [own, other] = withVariant(walk)
    expect(own).toBe(walk)
    expect(other.key).toBe('p/walk~flat')
    expect(other.layer.id).toBe(layer.id)
    expect(other.layer.style).toEqual({ ...layer.style, field: 'flat' })
    expect(other.layer.range).toBeUndefined()
    expect(other.layer.distribution).toBeUndefined()
    expect(other.layer.versus).toBeUndefined()
  })

  it('is compared with first, but never listed as a question', () => {
    const entries = buildEntries(withVariant(walk))
    expect(entries).toHaveLength(1)
    expect(entries[0].members).toHaveLength(1)
    expect(defaultCompare(entries, 'p/walk')).toBe('p/walk~flat')
  })

  it('reads the other value and only the remarks that are true, and none without a value', () => {
    const at = (properties: Record<string, unknown>) =>
      readingOf({ ...walk, stats: {} }, properties)
    const doubtful = at({ [measured]: 3, flat: 5, doubtful: true })
    expect(doubtful.versus).toBe(5)
    expect(doubtful.notes.map((n) => n.es)).toEqual(['maybe'])
    expect(at({ [measured]: 3, flat: 5, doubtful: false }).notes).toEqual([])
    expect(at({ doubtful: true }).notes).toEqual([])
    expect(at({ doubtful: true }).versus).toBeUndefined()
  })

  it('draws a marked remark over the data, and is checked for its field types', () => {
    const ids = layerSpecs('p/walk', layer, {}).map((s) => s.id)
    expect(ids.at(-1)).toBe('p/walk/mark-doubtful')
    const check = (l: object) => checkEtapas({ ...file, schema_version: '1.1', layers: [l] })
    expect(check(layer)).toEqual([])
    expect(check({ ...layer, notes: [{ ...layer.notes[0], field: 'flat' }] })).toHaveLength(1)
    expect(check({ ...layer, versus: { ...layer.versus, field: 'nope' } })).toHaveLength(1)
  })
})

describe('keeping the picked street in view', () => {
  const card = { left: 0, top: 400, right: 375, bottom: 776 }
  const header = { left: 8, top: 8, right: 367, bottom: 160 }

  it('moves a street out from under the phone card, vertically only', () => {
    expect(panToClear({ x: 180, y: 500 }, card, header, 375)).toEqual([0, 220])
  })

  it('leaves a visible street alone', () => {
    expect(panToClear({ x: 180, y: 250 }, card, header, 375)).toBeNull()
  })

  it('moves sideways on a desktop', () => {
    const left = { left: 16, top: 16, right: 376, bottom: 800 }
    const right = { left: 1024, top: 16, right: 1344, bottom: 800 }
    expect(panToClear({ x: 200, y: 300 }, left, right, 1360)).toEqual([-500, 0])
  })
})
