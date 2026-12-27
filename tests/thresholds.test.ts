import { describe, expect, it } from 'vitest'
import parts from '../src/content/parts.json'
import sites from '../src/content/sites.json'
import content from '../src/content/thresholds.json'
import { BETTER, WORSE, twoSided } from '../src/etapas/ramps.ts'
import { withThreshold } from '../src/etapas/thresholds.ts'
import type { LoadedLayer, Threshold } from '../src/etapas/types.ts'
import { siteFilter } from '../src/map/sites.ts'

const thresholds = Object.values(content) as Threshold[]
const loaded = (style: object) =>
  ({
    key: 'p/capa',
    producer: 'p',
    layer: { id: 'capa', style: { field: 'v', kind: 'sequential', ...style } },
  }) as unknown as LoadedLayer
const rule = (extra: object) =>
  ({ 'p/capa': { middle: 5, good: 'low', why: {}, source: '', ...extra } }) as unknown as Record<
    string,
    Threshold
  >

describe('colours that turn at a published value', () => {
  it('puts the better colour on the side the source names', () => {
    const [near, far] = [BETTER, WORSE].map((c) => c.map((hex) => hex.toLowerCase()))
    expect(twoSided([0, 2, 5, 9], 5, 'low')).toEqual([...near, ...far])
    expect(twoSided([0, 2, 5, 9], 5, 'high')).toEqual(
      [...far].reverse().concat([...near].reverse()),
    )
  })

  it('names a reason in both languages, and a class that starts at the value', () => {
    for (const { why, source, breaks, middle } of thresholds) {
      expect(why.es && why.en).toBeTruthy()
      if (source) expect(source).toMatch(/^https:/)
      if (breaks) expect(breaks).toContain(middle)
    }
  })

  it('keeps the producer’s classes unless they miss the value', () => {
    const own = { breaks: [0, 5, 9], breaks_method: 'quantile' }
    expect(withThreshold(loaded(own), rule({})).layer.style).toMatchObject({ ...own, middle: 5 })
    const changed = withThreshold(loaded(own), rule({ breaks: [0, 5] })).layer.style
    expect(changed.breaks).toEqual([0, 5])
    expect(changed.breaks_method).toBeUndefined()
    expect(withThreshold(loaded(own), {}).threshold).toBeUndefined()
  })
})

describe('places drawn over a measure', () => {
  it('come from layers the atlas lists', () => {
    const raw = parts.datasets.flatMap((d) => d.raw)
    for (const { layer } of Object.values(sites)) expect(raw).toContain(layer)
  })

  it('are only the ones the measure used', () => {
    expect(siteFilter([{ field: 'tipo', in: ['publico'] }])).toEqual([
      'all',
      ['in', ['to-string', ['get', 'tipo']], ['literal', ['publico']]],
    ])
  })
})

describe('themes', () => {
  it('give every insight a chapter, except the one shown first', () => {
    const known = parts.themes.map((t) => t.id)
    for (const i of parts.insights) if (!i.featured) expect(known).toContain(i.theme)
  })
})
