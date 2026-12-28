// What every map here starts from: the basemap split in two, and the file reader.
import * as maplibregl from 'maplibre-gl'
import type { StyleSpecification } from 'maplibre-gl'
// MapLibre 6 ships its worker as a separate module; Vite must emit it as a file.
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url'
import { Protocol } from 'pmtiles'
import { archive } from '../etapas/archive.ts'
import { BASEMAP_SOURCE, type Lang, basemapLayers, basemapUrls } from './basemap.ts'
import { siteRoot } from './siteRoot.ts'

const ATTRIBUTION =
  '<a href="https://www.openstreetmap.org/copyright">© OpenStreetMap</a> · <a href="https://protomaps.com">Protomaps</a>'

maplibregl.setWorkerUrl(workerUrl)
let protocolAdded = false

export function addProtocol() {
  if (protocolAdded) return
  const protocol = new Protocol()
  maplibregl.addProtocol('pmtiles', (request, controller) => {
    // pmtiles://<file> for the description, pmtiles://<file>/z/x/y for a tile.
    const url = request.url.replace(/^pmtiles:\/\//, '').replace(/\/\d+\/\d+\/\d+$/, '')
    if (!protocol.get(url)) protocol.add(archive(url))
    return protocol.tile(request, controller)
  })
  protocolAdded = true
}

export function buildStyle(lang: Lang): StyleSpecification {
  const urls = basemapUrls(siteRoot())
  const { base, labels } = basemapLayers(lang)
  return {
    version: 8,
    glyphs: urls.glyphs,
    sprite: urls.sprite,
    sources: {
      [BASEMAP_SOURCE]: { type: 'vector', url: urls.tiles, attribution: ATTRIBUTION },
    },
    // Data layers go between base and labels.
    layers: [...base, ...labels],
  }
}
