// Build a private preview of the whole atlas, with layers that are not released yet.
//
//   npm run preview:build    copies each producer's public layers and builds the site
//   npm run preview:open     serves it on this computer and opens the browser
//
// It reads the producers' folders named in .env.local (BOGOTA_*_ETAPAS), keeps only layers
// marked public, and checks them as strictly as a release. Nothing is uploaded, and the
// result goes to build/preview/, which git ignores and the deploy never sees.
import { execFileSync } from 'node:child_process'
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { basename, join, resolve } from 'node:path'
import { checkEtapas } from './check-etapas.ts'

const root = new URL('..', import.meta.url).pathname
const site = join(root, 'build/preview')
const { basemap } = JSON.parse(readFileSync(join(root, 'atlas.config.json'), 'utf8'))

// Build without public/, whose data belongs to another mode; add its other files by hand.
execFileSync('npx', ['vite', 'build', '--outDir', site, '--emptyOutDir', '--logLevel', 'warn'], {
  cwd: root,
  stdio: 'inherit',
  env: { ...process.env, ATLAS_PREVIEW: '1' },
})
cpSync(join(root, 'public'), site, {
  recursive: true,
  filter: (path) => basename(path) !== 'data',
})
const data = join(site, 'data')
cpSync(join(root, 'public/data/basemap', basemap.release), join(data, 'basemap', basemap.release), {
  recursive: true,
})

/**
 * Requests to producers that the atlas already understands but their files do not carry yet.
 * Delete each line once the producer publishes it.
 */
const pending = {
  calor_superficie: { middle: 0 },
  calor_imagen: { middle: 0 },
  pm25_2023: { ramp: 'harm' },
  pm25_2024: { ramp: 'harm' },
  pm25_2025: { ramp: 'harm' },
}
const sourceIds = { gtfs_transmilenio: 'tm_gtfs', ideca_ciclovia: 'idrd_ciclovia' }

const index = []
const folders = Object.entries(process.env)
  .filter(([name, folder]) => /^BOGOTA_[A-Z]+_ETAPAS$/.test(name) && folder)
  .sort()
for (const [name, folder] of folders) {
  const source = resolve(root, folder)
  const producer = name.replace('_ETAPAS', '').toLowerCase().replace('_', '-')
  if (!existsSync(join(source, 'etapas.json'))) {
    console.log(`${producer}: no etapas.json in ${folder}, skipped`)
    continue
  }
  const etapas = JSON.parse(readFileSync(join(source, 'etapas.json'), 'utf8'))
  etapas.layers = etapas.layers.filter((layer) => layer.public)
  for (const layer of etapas.layers) Object.assign(layer.style, pending[layer.id])
  const errors = checkEtapas(etapas, { release: true })
  if (errors.length) throw new Error(`${producer}:\n  ${errors.join('\n  ')}`)
  const target = join(data, producer, 'preview')
  rmSync(target, { recursive: true, force: true })
  mkdirSync(target, { recursive: true })
  for (const file of new Set(etapas.layers.map((layer) => layer.file))) {
    cpSync(join(source, file), join(target, file), { dereference: true })
  }
  writeFileSync(join(target, 'etapas.json'), JSON.stringify(etapas))
  index.push({
    producer,
    path: `${producer}/preview/etapas.json`,
    channel: 'preview',
    tag: etapas.commit,
  })
  console.log(`${producer}: ${etapas.layers.length} layers`)
}
if (process.env.BOGOTA_SIMILAR) {
  const source = resolve(root, process.env.BOGOTA_SIMILAR)
  const meta = JSON.parse(readFileSync(join(source, 'similar.json'), 'utf8'))
  for (const feature of meta.features) {
    feature.sources = feature.sources.map((id) => sourceIds[id] ?? id)
  }
  mkdirSync(join(data, 'similar'), { recursive: true })
  for (const { file } of [meta.index, ...meta.files]) {
    cpSync(join(source, file), join(data, 'similar', file))
  }
  writeFileSync(join(data, 'similar/similar.json'), JSON.stringify(meta))
  console.log('streets like this one: included')
}
writeFileSync(join(data, 'etapas-index.json'), JSON.stringify(index, null, 2) + '\n')
console.log('Ready. Open it with: npm run preview:open')
