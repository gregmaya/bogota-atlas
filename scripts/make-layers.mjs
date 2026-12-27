// Put the public layers that the deploy cannot download by itself into one file (ADR-0014):
//
//   npm run layers:build -- layers-2026-12-27
//
// Producers with a public release pinned in atlas.config.json are left out: the deploy gets
// them from their own repository. The result is build/layers/<name>.tar, plus the two lines
// that atlas.config.json needs. Uploading it is a separate step, by hand.
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { createReadStream, mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { copyPublicLayers } from './public-layers.mjs'

const root = new URL('..', import.meta.url).pathname
const name = process.argv[2]
if (!/^layers-[\w.-]+$/.test(name ?? '')) throw new Error('Name the bundle, e.g. layers-2026-12-27')
const { producers } = JSON.parse(readFileSync(join(root, 'atlas.config.json'), 'utf8'))
const out = join(root, 'build/layers')
const data = join(out, name)
rmSync(data, { recursive: true, force: true })
mkdirSync(data, { recursive: true })
const index = await copyPublicLayers(data, {
  folder: name,
  channel: 'release',
  skip: Object.keys(producers).filter((p) => producers[p].release),
})
writeFileSync(join(data, 'layers-index.json'), JSON.stringify(index, null, 2) + '\n')
const tar = `${data}.tar`
execFileSync('tar', ['--no-xattrs', '-cf', tar, '-C', data, '.'], {
  env: { ...process.env, COPYFILE_DISABLE: '1' },
})
rmSync(data, { recursive: true })
const hash = createHash('sha256')
for await (const chunk of createReadStream(tar)) hash.update(chunk)
console.log(`${tar} (${(statSync(tar).size / 2 ** 20).toFixed(0)} MB)`)
console.log(JSON.stringify({ layers: { release: name, sha256: hash.digest('hex') } }, null, 2))
