// Copy the producers' public layers from their folders on this computer (BOGOTA_*_ETAPAS in
// .env.local) into a site's data folder, checked as strictly as a release.
// Used by make-preview.mjs (the private preview) and make-layers.mjs (the live site's bundle).
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { checkEtapas } from './check-etapas.ts'
import { packStreets } from './pack-streets.mjs'

const root = new URL('..', import.meta.url).pathname
const { pack } = JSON.parse(readFileSync(join(root, 'atlas.config.json'), 'utf8'))

/**
 * @param {string} data where the layers go: <data>/<producer>/<folder>/
 * @param {{ folder: string, channel: string, skip?: string[], undecided?: string[] }} options
 *   skip: producers that reach the site another way; undecided: ids of layers that are not
 *   public yet but may enter a private preview.
 * @returns the entries for etapas-index.json
 */
export async function copyPublicLayers(data, { folder, channel, skip = [], undecided = [] }) {
  const index = []
  const folders = Object.entries(process.env)
    .filter(([name, path]) => /^BOGOTA_[A-Z_]+_ETAPAS$/.test(name) && path)
    .sort()
  for (const [name, path] of folders) {
    const source = resolve(root, path)
    const producer = name.replace('_ETAPAS', '').toLowerCase().replaceAll('_', '-')
    if (skip.includes(producer)) continue
    if (!existsSync(join(source, 'etapas.json'))) {
      console.log(`${producer}: no etapas.json in ${path}, skipped`)
      continue
    }
    const etapas = JSON.parse(readFileSync(join(source, 'etapas.json'), 'utf8'))
    // Layers their owner has not decided on yet: let into a private build one by one, by id.
    // The producer's file keeps its flag, so a release still refuses them.
    etapas.layers = etapas.layers
      .map((layer) => (undecided.includes(layer.id) ? { ...layer, public: true } : layer))
      .filter((layer) => layer.public)
    if (!etapas.layers.length) {
      console.log(`${producer}: no public layers, left out`)
      continue
    }
    const errors = checkEtapas(etapas, { release: true })
    if (errors.length) throw new Error(`${producer}:\n  ${errors.join('\n  ')}`)
    const target = join(data, producer, folder)
    rmSync(target, { recursive: true, force: true })
    mkdirSync(target, { recursive: true })
    if (pack.includes(producer)) {
      const cache = join(root, 'build/packed', producer)
      etapas.layers = await packStreets(etapas.layers, source, target, cache)
    }
    for (const file of new Set(etapas.layers.map((layer) => layer.file))) {
      if (existsSync(join(target, file))) continue
      cpSync(join(source, file), join(target, file), { dereference: true })
    }
    writeFileSync(join(target, 'etapas.json'), JSON.stringify(etapas))
    index.push({
      producer,
      path: `${producer}/${folder}/etapas.json`,
      channel,
      tag: etapas.commit,
    })
    console.log(`${producer}: ${etapas.layers.length} layers`)
  }
  if (process.env.BOGOTA_SIMILAR) {
    const source = resolve(root, process.env.BOGOTA_SIMILAR)
    const meta = JSON.parse(readFileSync(join(source, 'similar.json'), 'utf8'))
    mkdirSync(join(data, 'similar'), { recursive: true })
    for (const { file } of [meta.index, ...(meta.chain ? [meta.chain] : []), ...meta.files]) {
      cpSync(join(source, file), join(data, 'similar', file))
    }
    writeFileSync(join(data, 'similar/similar.json'), JSON.stringify(meta))
    console.log('streets like this one: included')
  }
  return index
}
