// Build a private preview of the whole atlas, with layers that are not released yet.
//
//   npm run preview:build    copies each producer's public layers and builds the site
//   npm run preview:open     serves it on this computer and opens the browser
//
// It reads the producers' folders named in .env.local (BOGOTA_*_ETAPAS), keeps only layers
// marked public, and checks them as strictly as a release. Nothing is uploaded, and the
// result goes to build/preview/, which git ignores and the deploy never sees.
import { execFileSync } from 'node:child_process'
import { cpSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { basename, join } from 'node:path'
import { copyPublicLayers } from './public-layers.mjs'

const root = new URL('..', import.meta.url).pathname
const finished = join(root, 'build/preview')
// Built beside the preview in use, which stays open until the new one is complete.
const site = join(root, 'build/preview-next')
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

const index = await copyPublicLayers(data, {
  folder: 'preview',
  channel: 'preview',
  undecided: (process.env.PREVIEW_ALSO ?? '').split(',').filter(Boolean),
})
writeFileSync(join(data, 'etapas-index.json'), JSON.stringify(index, null, 2) + '\n')
if (process.argv.includes('--draft')) {
  console.log('Draft ready in build/preview-next. The preview in use has not changed.')
  process.exit()
}
rmSync(finished, { recursive: true, force: true })
renameSync(site, finished)
console.log('Ready. Open it with: npm run preview:open')
