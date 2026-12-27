import { describe, expect, it } from 'vitest'
import { ABOVE, BELOW, HARM, twoSided } from '../src/etapas/ramps.ts'
import { listed } from '../src/etapas/load.ts'
import { isRating, layerSpecs, sequentialClasses } from '../src/etapas/style.ts'
import type { EtapasLayer } from '../src/etapas/types.ts'
import { legendFor } from '../src/panels/legend.ts'
import { findSimilar, spreadWeights } from '../src/similar/match.ts'
import { readStreets } from '../src/similar/read.ts'
import { likeness } from '../src/similar/words.ts'
import { positionOf } from '../src/street/position.ts'
import { readingOf } from '../src/street/profile.ts'
import { formatValue, unitText } from '../src/street/words.ts'

const layer = (style: Partial<EtapasLayer['style']>, more: Partial<EtapasLayer> = {}) =>
  ({
    id: 'capa',
    title: { es: 'Capa', en: 'Layer' },
    group: 'ambiente',
    level: 'segmento',
    geometry: 'line',
    fields: ['segment_id', 'v'],
    minzoom: 11,
    style: { field: 'v', kind: 'sequential', ...style },
    ...more,
  }) as EtapasLayer

describe('streets like this one', () => {
  // Four streets about 2 km apart, on one line; the third has no data for "b".
  const ids = ['00000000000a', '00000000000b', '00000000000c', '00000000000d']
  const meta = {
    count: 4,
    index: { file: 'i', bounds: [-74.2, 4.5, -74.0, 4.8] as [number, number, number, number] },
    files: [{ file: 'm', features: ['a', 'b'] }],
  }
  const index = new ArrayBuffer(40)
  ids.forEach((id, row) => {
    for (let k = 0; k < 6; k++) {
      new Uint8Array(index)[row * 6 + k] = parseInt(id.slice(k * 2, k * 2 + 2), 16)
    }
    new DataView(index).setUint16(24 + row * 2, row * 6000, true)
  })
  const m = new Uint8Array([100, 105, 100, 250, 50, 55, 255, 50]).buffer

  it('reads the files and finds the nearest in character, never the street itself', () => {
    const { streets, rowOf, idOf } = readStreets(meta, { i: index, m })
    expect(rowOf(ids[2])).toBe(2)
    expect(rowOf('ffffffffffff')).toBe(-1)
    const weights = spreadWeights(
      [
        { id: 'a', group: 'x' },
        { id: 'b', group: 'y' },
      ],
      { x: 1, y: 1 },
    )
    const options = { limit: 3, awayM: 500, apartM: 500, coverage: 0.5, unknown: 0.25 }
    const { matches } = findSimilar(streets, 0, weights, options)
    expect(matches.map((r) => idOf(r.row))).toEqual([ids[1], ids[2], ids[3]])
    expect(matches[1].unknown).toEqual(['b'])
  })

  it('leaves out the measures of a file that did not load', () => {
    expect(readStreets(meta, { i: index }).streets.features).toEqual([])
  })

  it('names how alike two streets are', () => {
    expect([0.1, 0.15, 0.3].map(likeness)).toEqual([
      'similar.very',
      'similar.quite',
      'similar.loose',
    ])
  })
})

describe('scales with a meaning of their own', () => {
  it('colours both sides of a middle value, palest beside it', () => {
    expect(twoSided([-8, -4, 0, 2], 0)).toEqual([
      BELOW[0].toLowerCase(),
      BELOW[1].toLowerCase(),
      ABOVE[0].toLowerCase(),
      ABOVE[1].toLowerCase(),
    ])
    expect(twoSided([0, 1], 0)).toHaveLength(2)
  })

  it('uses another hue where more is worse', () => {
    const classes = sequentialClasses(layer({ breaks: [0, 10], ramp: 'harm' }), {})
    expect(classes?.colours.at(-1)).toBe(HARM[1].toLowerCase())
  })

  it('reads whole steps as a rating, without ranking streets', () => {
    const estrato = layer({ breaks: [1, 2, 3, 4, 5, 6] })
    expect(isRating(estrato, { min: 1, max: 6 })).toBe(true)
    expect(isRating(estrato, { min: 1, max: 40 })).toBe(false) // open-ended counts are ranges
    expect(positionOf(3, estrato, { min: 1, max: 6 })).toBeNull()
  })

  it('lists a grey category once', () => {
    const doubts = layer({
      kind: 'categorical',
      labels: { steep: { es: 'a', en: 'a' }, sure: { es: 'b', en: 'b' } },
      muted: { field: 'v', value: 'sure', label: { es: 'b', en: 'b' } },
    })
    const legend = legendFor(doubts, { values: ['steep', 'sure'] })
    expect(legend?.kind === 'categorical' && legend.items.map((i) => i.value)).toEqual(['steep'])
  })

  it('calls a street outside only when the area studied leaves it out', () => {
    const grey = (field: string) =>
      readingOf(
        {
          key: 'p/capa',
          producer: 'p',
          channel: 'release',
          tilesUrl: '',
          stats: {},
          layer: layer({ muted: { field, value: false, label: { es: 'x', en: 'x' } } }),
        },
        { v: 1, [field]: false },
      )
    expect(grey('urbano').outside).toBe(true)
    expect(grey('con_estrato')).toMatchObject({ muted: true, outside: false })
  })
})

describe('years, shared files and previews', () => {
  it('writes a year without separator or unit', () => {
    const year = { es: 'año', en: 'year' }
    expect(formatValue('es', 1997, year)).toBe('1997')
    expect(unitText('es', year)).toBe('')
    expect(formatValue('es', 1997)).toBe('1.997')
  })

  it('draws a layer from a file shared with others', () => {
    const [spec] = layerSpecs(
      'p/capa',
      layer({ breaks: [0, 1] }, { source_layer: 'calles' }),
      {},
      'f',
    )
    expect(spec).toMatchObject({ source: 'f', 'source-layer': 'calles' })
  })

  it('lists preview layers without Etapas, and still hides work in progress', () => {
    const entry = { producer: 'p', path: '' }
    expect(listed({ ...entry, channel: 'preview' }, false)).toBe(true)
    expect(listed({ ...entry, channel: 'local' }, false)).toBe(false)
  })
})
