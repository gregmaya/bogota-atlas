// Check etapas.json files against schema/etapas.schema.json, plus the rules
// JSON Schema can't express. Used by the tests now and by the deploy in Phase 2.
//
//   node scripts/check-etapas.ts <etapas.json>... [--release]
//
// --release also rejects any layer with public: false (ADR-0006): release
// builds must never carry private layers, even though producers exclude them.
import { Ajv2020 } from 'ajv/dist/2020.js'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const schemaPath = new URL('../schema/etapas.schema.json', import.meta.url)
const schema = JSON.parse(readFileSync(schemaPath, 'utf8')) as object
// strictTypes and strictRequired off: both misfire on the schema's if/then rules.
const ajv = new Ajv2020({
  allErrors: true,
  strict: true,
  strictTypes: false,
  strictRequired: false,
})
const validate = ajv.compile(schema)

interface Layer {
  id: string
  public: boolean
  fields: string[]
  style: {
    field: string
    breaks?: number[]
    labels?: Record<string, unknown>
    muted?: { field: string; value: boolean | string | number }
  }
  geometry: string
  source_layer?: string
  encoding?: { scale: number; offset: number }
  group: string
  level: string
  range?: { low: string; high: string }
  versus?: { field: string }
  notes?: { field: string; mark?: boolean }[]
  distribution?: { percentiles: number[] }
  period?: { start: number; end?: number }
  network_version?: string
  series?: { id: string; title: { es: string; en: string } }
  parameter?: { value: number; unit?: string }
  sources: string[]
  minzoom: number
  maxzoom: number
  file: string
  field_types: Record<string, string>
  vigencia: Record<string, string | null>
  bounds: [number, number, number, number]
}

const sameSet = (a: string[], b: string[]) =>
  a.length === b.length && [...a].sort().join('\u0000') === [...b].sort().join('\u0000')

/** All problems found in one parsed etapas.json; empty when it's valid. */
export function checkEtapas(data: unknown, { release = false } = {}): string[] {
  if (!validate(data)) {
    return (validate.errors ?? []).map((e) => `${e.instancePath || '/'} ${e.message ?? ''}`.trim())
  }
  const errors: string[] = []
  const layers = (data as { layers: Layer[] }).layers
  const seen = new Set<string>()
  layers.forEach((layer, i) => {
    const at = `/layers/${i} (${layer.id})`
    if (seen.has(layer.id)) errors.push(`${at} id is not unique in this file`)
    seen.add(layer.id)
    if (!layer.source_layer && layer.file !== `${layer.id}.pmtiles`)
      errors.push(`${at} file must be ${layer.id}.pmtiles`)
    if (!layer.fields.includes(layer.style.field)) {
      errors.push(`${at} style.field ${layer.style.field} is not in fields`)
    }
    if (!sameSet(layer.fields, Object.keys(layer.field_types))) {
      errors.push(`${at} field_types must list exactly the fields`)
    }
    if (!sameSet(layer.sources, Object.keys(layer.vigencia))) {
      errors.push(`${at} vigencia must list exactly the sources`)
    }
    const breaks = layer.style.breaks
    if (breaks && breaks.some((b, j) => j > 0 && b <= breaks[j - 1])) {
      errors.push(`${at} style.breaks must be strictly ascending`)
    }
    const muted = layer.style.muted
    if (muted) {
      if (!layer.fields.includes(muted.field)) {
        errors.push(`${at} style.muted.field ${muted.field} is not in fields`)
      } else if (layer.field_types[muted.field] !== typeof muted.value) {
        errors.push(`${at} style.muted.value is not a ${layer.field_types[muted.field]}`)
      }
    }
    const { range, versus, notes = [] } = layer
    const extra: [string, string, string][] = [
      ...(range ? [range.low, range.high] : []).map((f): [string, string, string] => [
        'range',
        f,
        'number',
      ]),
      ...(versus ? [versus.field] : []).map((f): [string, string, string] => [
        'versus',
        f,
        'number',
      ]),
      ...notes.map((n): [string, string, string] => ['notes', n.field, 'boolean']),
    ]
    for (const [key, field, type] of extra) {
      if (!layer.fields.includes(field)) errors.push(`${at} ${key} field ${field} is not in fields`)
      else if (layer.field_types[field] !== type) errors.push(`${at} ${field} is not a ${type}`)
    }
    if (versus && !breaks) errors.push(`${at} versus needs style.breaks, shared by both sides`)
    if (notes.some((n) => n.mark) && layer.geometry !== 'line') {
      errors.push(`${at} only lines can carry a marked note`)
    }
    const percentiles = layer.distribution?.percentiles
    if (percentiles?.some((p, j) => j > 0 && p < percentiles[j - 1])) {
      errors.push(`${at} distribution.percentiles must not descend`)
    }
    if (layer.period?.end !== undefined && layer.period.end < layer.period.start) {
      errors.push(`${at} period ends before it starts`)
    }
    if (layer.network_version && !layer.fields.includes('segment_id')) {
      errors.push(`${at} network_version needs segment_id in fields`)
    }
    if ((layer.geometry === 'raster') !== Boolean(layer.encoding)) {
      errors.push(`${at} encoding goes with geometry raster, and only with it`)
    }
    if (layer.geometry === 'raster' && !breaks && !layer.style.labels) {
      errors.push(`${at} an image needs style.breaks or style.labels`)
    }
    if (layer.minzoom > layer.maxzoom) errors.push(`${at} minzoom is above maxzoom`)
    const [west, south, east, north] = layer.bounds
    if (west >= east || south >= north)
      errors.push(`${at} bounds are not [west, south, east, north]`)
    if (release && !layer.public) errors.push(`${at} is private (public: false) in a release build`)
  })
  // Layers of one series: same group, same title and unit, distinct values.
  const series = new Map<string, Layer[]>()
  for (const layer of layers) {
    if (layer.series) series.set(layer.series.id, [...(series.get(layer.series.id) ?? []), layer])
  }
  for (const [id, members] of series) {
    const [first] = members
    const same = (pick: (l: Layer) => unknown) =>
      members.every((l) => JSON.stringify(pick(l)) === JSON.stringify(pick(first)))
    if (!same((l) => l.group)) errors.push(`series ${id} mixes groups`)
    if (!same((l) => l.series?.title)) errors.push(`series ${id} has different titles`)
    if (!same((l) => l.parameter?.unit)) errors.push(`series ${id} has different parameter units`)
    const values = members.map((l) => l.parameter?.value)
    if (new Set(values).size !== values.length) {
      errors.push(`series ${id} repeats a parameter value`)
    }
  }
  return errors
}

// Command line
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const release = process.argv.includes('--release')
  const files = process.argv.slice(2).filter((a) => !a.startsWith('--'))
  let failed = false
  for (const file of files) {
    const errors = checkEtapas(JSON.parse(readFileSync(file, 'utf8')), { release })
    if (errors.length) {
      failed = true
      console.error(`${file}:\n  ${errors.join('\n  ')}`)
    } else console.log(`${file}: ok`)
  }
  if (failed) process.exit(1)
}
