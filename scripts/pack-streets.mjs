// Put several street layers of one producer into one tile file, so the lines are stored once.
//
// Producers publish one file per measure. Side by side those files repeat the same 100,000
// lines, which is most of their size. This joins the measures onto the first file by
// segment_id (tippecanoe's tile-join). Values and geometry stay as they are; only the file
// changes, and `file` and `source_layer` in the layer list say so.
import { execFileSync, spawn } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { createInterface } from 'node:readline'

const KEY = 'segment_id'

/** Every street's values in one file, read at its closest zoom, where no street is left out. */
async function valuesOf(file, zoom, fields) {
  const decode = spawn('tippecanoe-decode', ['-c', `-z${zoom}`, `-Z${zoom}`, file], {
    stdio: ['ignore', 'pipe', 'ignore'],
  })
  const rows = new Map()
  for await (const line of createInterface({ input: decode.stdout })) {
    const start = line.indexOf('"properties": ')
    const end = line.indexOf(', "geometry"')
    if (start < 0 || end < 0) continue
    const properties = JSON.parse(line.slice(start + 14, end))
    rows.set(
      properties[KEY],
      fields.map((f) => properties[f] ?? ''),
    )
  }
  return rows
}

/** Layers with their new `file` and `source_layer`, or as they were when there is nothing to pack. */
export async function packStreets(layers, source, target, cache, also) {
  const streets = layers.filter((l) => l.level === 'segmento' && !l.source_layer)
  if (streets.length < 2) return layers
  const [first, ...rest] = streets
  const alike = (l) => l.minzoom === first.minzoom && l.maxzoom === first.maxzoom
  if (!rest.every(alike)) throw new Error('These street layers have different zooms')
  const own = (l) => l.fields.filter((f) => !first.fields.includes(f))
  // One more field from the producer's table that its tiles do not hold yet: a CSV of segment_id
  // and that field, as words, with only the streets that have it.
  const [head, ...marked] = also ? readFileSync(also, 'utf8').trim().split(/\r?\n/) : []
  const extra = head?.split(',')[1]
  const marks = new Map(marked.map((line) => line.split(',')))
  const columns = [...rest.flatMap(own), ...(extra ? [extra] : [])]
  if (new Set(columns).size !== columns.length) throw new Error('Two layers share a field')
  // tile-join reads true and false as words, so only fields the first file has may be booleans.
  if (rest.some((l) => own(l).some((f) => l.field_types[f] === 'boolean')))
    throw new Error('A yes or no field cannot be joined')

  const name = `${first.id}_y_mas`
  const packed = join(cache, `${name}.pmtiles`)
  const inputs = [...streets.map((l) => join(source, l.file)), ...(also ? [also] : [])]
  const newest = Math.max(...inputs.map((f) => statSync(f).mtimeMs))
  if (!existsSync(packed) || statSync(packed).mtimeMs < newest) {
    mkdirSync(cache, { recursive: true })
    const tables = []
    for (const l of rest) tables.push(await valuesOf(join(source, l.file), l.maxzoom, own(l)))
    const ids = new Set([...tables.flatMap((t) => [...t.keys()]), ...marks.keys()])
    const empty = rest.map((l) => own(l).map(() => ''))
    const csv = join(cache, `${name}.csv`)
    const lines = [...ids].map((id) =>
      [
        id,
        ...tables.flatMap((t, i) => t.get(id) ?? empty[i]),
        ...(extra ? [marks.get(id) ?? ''] : []),
      ].join(','),
    )
    writeFileSync(csv, [[KEY, ...columns].join(','), ...lines].join('\n') + '\n')
    rmSync(packed, { force: true })
    execFileSync('tile-join', ['-f', '-pk', '-c', csv, '-o', packed, join(source, first.file)], {
      stdio: 'ignore',
    })
    rmSync(csv)
  }
  execFileSync('cp', [packed, join(target, `${name}.pmtiles`)])
  return layers.map((l) =>
    streets.includes(l)
      ? {
          ...l,
          file: `${name}.pmtiles`,
          source_layer: first.id,
          ...(extra && {
            fields: [...l.fields, extra],
            field_types: { ...l.field_types, [extra]: 'string' },
          }),
        }
      : l,
  )
}
