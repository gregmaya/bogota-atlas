// Make the homepage's pictures from the atlas's own maps: the same place as published and on
// the streets. Run it again when one of these layers changes, with a preview being served:
//
//   PLAYWRIGHT=<folder of an installed playwright> node scripts/home-pictures.mjs http://localhost:4400/bogota-atlas/
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'

const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT ?? 'playwright')
const site = process.argv[2]
const VIEW = '#15/4.6480/-74.0590'
const { datasets } = JSON.parse(
  await import('node:fs').then((fs) =>
    fs.readFileSync(new URL('../src/content/parts.json', import.meta.url), 'utf8'),
  ),
)
const browser = await chromium.launch({
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
})
const page = await browser.newPage({ viewport: { width: 1200, height: 600 } })
const index = await (await fetch(new URL('data/etapas-index.json', site))).json()
const layers = []
for (const { path } of index) {
  const { producer, layers: own } = await (await fetch(new URL(`data/${path}`, site))).json()
  layers.push(...own.map((l) => ({ key: `${producer}/${l.id}`, ...l })))
}
/** The layer an id in parts.json stands for: itself, or the latest of its series. */
const keyOf = (id) =>
  (
    layers.find((l) => l.key === id) ??
    layers.findLast((l) => `${l.key.split('/')[0]}/${l.series?.id}` === id)
  ).key

for (const id of ['estrato', 'verdor', 'arboles']) {
  const dataset = datasets.find((d) => d.id === id)
  for (const side of ['raw', 'streets']) {
    const key = keyOf(dataset[side][0])
    await page.goto('about:blank')
    await page.goto(`${site}?part=data&layers=${key}&labels=0&opacity=95${VIEW}`)
    await page.addStyleTag({
      content:
        'header, #street-card, #map-panels, [class*=sources], .maplibregl-ctrl { display: none !important }',
    })
    await page.waitForTimeout(9000)
    const path = fileURLToPath(new URL(`../public/home/${id}-${side}.jpg`, import.meta.url))
    await page.screenshot({ path, type: 'jpeg', quality: 80 })
    console.log(id, side, key)
  }
}
await browser.close()
