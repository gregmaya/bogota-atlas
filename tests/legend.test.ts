import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import type { EtapasFile, EtapasLayer } from '../src/etapas/types.ts'
import { legendFor } from '../src/panels/legend.ts'

const fixture = (producer: string) =>
  JSON.parse(
    readFileSync(new URL(`fixtures/${producer}/etapas.json`, import.meta.url), 'utf8'),
  ) as EtapasFile
const layer = (producer: string, id: string) =>
  fixture(producer).layers.find((l) => l.id === id) as EtapasLayer

const closeness = layer('bogota-syntax', 'centralidad_armonica_800')
const streetType = layer('bogota-syntax', 'tipo_via')
const blocks = layer('bogota-pop', 'mgn_2018_manzanas')
const renobo = layer('bogota-syntax', 'renobo_piloto')

describe('legendFor', () => {
  it('builds one class per producer break, titled by series and parameter', () => {
    const legend = legendFor(closeness, { min: 0, max: 200 })
    expect(legend?.kind).toBe('sequential')
    if (legend?.kind !== 'sequential') return
    expect(legend.classes).toHaveLength(closeness.style.breaks!.length)
    expect(legend.classes[0].from).toBe(0)
    expect(legend.classes[0].to).toBe(closeness.style.breaks![1])
    expect(legend.classes.at(-1)?.to).toBeUndefined()
    expect(legend.fromProducer).toBe(true)
    expect(legend.title).toEqual(closeness.series?.title ?? closeness.title)
    expect(legend.geometry).toBe('line')
  })

  it('carries the muted label and how the breaks were made', () => {
    const muted = structuredClone(closeness)
    const label = { es: 'Contexto', en: 'Context' }
    muted.style.muted = { field: 'urbano', value: false, label }
    muted.style.breaks_method = 'quantile'
    const legend = legendFor(muted, {})
    expect(legend?.muted).toEqual(label)
    expect(legend?.kind === 'sequential' && legend.method).toBe('quantile')
  })

  it('marks the even-step fallback when the producer gives no breaks', () => {
    const legend = legendFor(blocks, { min: 0, max: 1000 })
    expect(legend?.kind === 'sequential' && legend.fromProducer).toBe(false)
  })

  it('lists categories as published, leaving blanks to the no-data swatch', () => {
    const legend = legendFor(streetType, { values: [' ', 'AC', 'CL'] })
    expect(legend?.kind).toBe('categorical')
    if (legend?.kind !== 'categorical') return
    expect(legend.items.map((i) => i.value)).toEqual(['AC', 'CL'])
  })

  it('has no ramp for outlines', () => {
    expect(legendFor(renobo, {})).toBeNull()
  })

  it('has no ramp when there are neither breaks nor stats', () => {
    expect(legendFor(blocks, {})).toBeNull()
  })
})
