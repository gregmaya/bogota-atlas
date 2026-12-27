// Build a private preview of the whole atlas, with layers that are not released yet.
//
//   npm run preview:build    copies each producer's public layers and builds the site
//   npm run preview:open     serves it on this computer and opens the browser
//
// It reads the producers' folders named in .env.local (BOGOTA_*_ETAPAS), keeps only layers
// marked public, and checks them as strictly as a release. Nothing is uploaded, and the
// result goes to build/preview/, which git ignores and the deploy never sees.
import { execFileSync } from 'node:child_process'
import {
  cpSync,
  existsSync,
  mkdirSync,
  readFileSync,
  renameSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { basename, join, resolve } from 'node:path'
import { checkEtapas } from './check-etapas.ts'
import { packStreets } from './pack-streets.mjs'

const root = new URL('..', import.meta.url).pathname
const finished = join(root, 'build/preview')
// Built beside the preview in use, which stays open until the new one is complete.
const site = join(root, 'build/preview-next')
const { basemap, pack } = JSON.parse(readFileSync(join(root, 'atlas.config.json'), 'utf8'))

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

const undecided = (process.env.PREVIEW_ALSO ?? '').split(',').filter(Boolean)
const index = []
const folders = Object.entries(process.env)
  .filter(([name, folder]) => /^BOGOTA_[A-Z_]+_ETAPAS$/.test(name) && folder)
  .sort()
for (const [name, folder] of folders) {
  const source = resolve(root, folder)
  const producer = name.replace('_ETAPAS', '').toLowerCase().replaceAll('_', '-')
  if (!existsSync(join(source, 'etapas.json'))) {
    console.log(`${producer}: no etapas.json in ${folder}, skipped`)
    continue
  }
  const etapas = JSON.parse(readFileSync(join(source, 'etapas.json'), 'utf8'))
  // Layers their owner has not decided on yet: let into this private build one by one, by id.
  // The producer's file keeps its flag, so a release still refuses them.
  etapas.layers = etapas.layers
    .map((layer) => (undecided.includes(layer.id) ? { ...layer, public: true } : layer))
    .filter((layer) => layer.public)
  const errors = checkEtapas(etapas, { release: true })
  if (errors.length) throw new Error(`${producer}:\n  ${errors.join('\n  ')}`)
  const target = join(data, producer, 'preview')
  rmSync(target, { recursive: true, force: true })
  mkdirSync(target, { recursive: true })
  if (pack.includes(producer)) {
    const cache = join(root, 'build/packed', producer)
    etapas.layers = await packStreets(
      etapas.layers,
      source,
      target,
      cache,
      process.env[name.replace('_ETAPAS', '_ALSO_FIELD')],
    )
  }
  for (const file of new Set(etapas.layers.map((layer) => layer.file))) {
    if (existsSync(join(target, file))) continue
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
  mkdirSync(join(data, 'similar'), { recursive: true })
  for (const { file } of [meta.index, ...(meta.chain ? [meta.chain] : []), ...meta.files]) {
    cpSync(join(source, file), join(data, 'similar', file))
  }
  writeFileSync(join(data, 'similar/similar.json'), JSON.stringify(meta))
  console.log('streets like this one: included')
}
writeFileSync(join(data, 'etapas-index.json'), JSON.stringify(index, null, 2) + '\n')
if (process.argv.includes('--draft')) {
  console.log('Draft ready in build/preview-next. The preview in use has not changed.')
  process.exit()
}
rmSync(finished, { recursive: true, force: true })
renameSync(site, finished)
console.log('Ready. Open it with: npm run preview:open')
