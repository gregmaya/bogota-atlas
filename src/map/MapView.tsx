import * as maplibregl from 'maplibre-gl'
import type { StyleSpecification } from 'maplibre-gl'
import 'maplibre-gl/dist/maplibre-gl.css'
// MapLibre 6 ships its worker as a separate module; Vite must emit it as a file.
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url'
import { Protocol } from 'pmtiles'
import { useEffect, useRef, useState } from 'react'
import config from '../../atlas.config.json'
import { t } from '../i18n/t.ts'
import { isOverlay } from '../panels/entries.ts'
import { BASEMAP_SOURCE, basemapLayers, basemapUrls, type Lang } from './basemap.ts'
import { addEtapasLayers, applyLayerState, layerIds, type LayerWithStats } from './etapasLayers.ts'
import { panToClear } from './reveal.ts'
import { showSelection } from './selection.ts'
import styles from './MapView.module.css'
import { siteRoot } from './siteRoot.ts'

const [west, south, east, north] = config.basemap.bounds
const ATTRIBUTION =
  '<a href="https://www.openstreetmap.org/copyright">© OpenStreetMap</a> · <a href="https://protomaps.com">Protomaps</a>'

/** Street layers start at zoom 11. */
const OPENING_ZOOM = 11
const CENTRE: [number, number] = [-74.09, 4.65]

let protocolAdded = false
maplibregl.setWorkerUrl(workerUrl)

function buildStyle(lang: Lang): StyleSpecification {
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

export interface MapViewProps {
  lang: Lang
  layers: LayerWithStats[]
  visible: Set<string>
  /** Basemap labels on or off. */
  labels: boolean
  /** The picked street and the visible layer to mark it on, if any. */
  selection: { layer: LayerWithStats; id: string } | null
  /** The point on the picked street, kept clear of the card. */
  picked: [number, number] | null
  /** The exact point picked, marked when the visible layer has no streets to outline. */
  marked: [number, number] | null
  /** Where to open when the URL has a street but no view. */
  start: [number, number] | null
  /** A click, or Enter on the focused map, at a point. */
  onPick: (point: [number, number]) => void
  /** The right-hand map of a comparison: follows the first, so it leaves the URL alone. */
  second?: boolean
  /** The map once loaded, null when it goes. */
  onMap: (map: maplibregl.Map | null) => void
}

/** Pixels around a click that still count as on the street: finger-sized. */
const PICK_PIXELS = 12

/** The map, created once per language and driven imperatively (ADR-0001). */
export function MapView({
  lang,
  layers,
  visible,
  labels,
  selection,
  picked,
  marked,
  start,
  onPick,
  second = false,
  onMap,
}: MapViewProps) {
  const container = useRef<HTMLDivElement>(null)
  const opening = useRef(start)
  const hasView = useRef(window.location.hash !== '')
  // The map with the language it was built for: on a language switch the old map is removed
  // in the same commit, before the new one loads, and must not be touched again.
  const [built, setBuilt] = useState<{ map: maplibregl.Map; lang: Lang } | null>(null)
  const map = built?.lang === lang ? built.map : null

  useEffect(() => {
    if (!container.current) return
    if (!protocolAdded) {
      maplibregl.addProtocol('pmtiles', new Protocol().tile)
      protocolAdded = true
    }
    const instance = new maplibregl.Map({
      container: container.current,
      style: buildStyle(lang),
      // A view in the URL (#zoom/lat/lon) wins over the default extent.
      ...(window.location.hash
        ? {}
        : opening.current
          ? { center: opening.current, zoom: 16 }
          : {
              bounds: [
                [west, south],
                [east, north],
              ] as [[number, number], [number, number]],
            }),
      maxBounds: [
        [west, south],
        [east, north],
      ],
      maxZoom: 19,
      hash: !second, // view in the URL: #zoom/lat/lon
      attributionControl: false, // sources are listed by the Sources panel
    })
    // A small screen fits the whole city only at a zoom where street layers are not drawn yet.
    if (!hasView.current && instance.getZoom() < OPENING_ZOOM) {
      instance.jumpTo({ center: CENTRE, zoom: OPENING_ZOOM })
    }
    if (!second) instance.addControl(new maplibregl.ScaleControl(), 'bottom-left')
    instance.once('load', () => {
      hasView.current = true
      setBuilt({ map: instance, lang })
      onMap(instance)
    })
    return () => {
      setBuilt(null)
      onMap(null)
      instance.remove()
    }
  }, [lang, second, onMap])

  useEffect(() => {
    if (!map) return
    addEtapasLayers(map, layers, basemapLayers(lang).labels[0]?.id)
    applyLayerState(map, visible)
  }, [map, lang, layers, visible])

  useEffect(() => {
    if (!map) return
    for (const { id } of basemapLayers(lang).labels) {
      if (map.getLayer(id)) map.setLayoutProperty(id, 'visibility', labels ? 'visible' : 'none')
    }
  }, [map, lang, labels])

  useEffect(() => {
    if (map) showSelection(map, selection)
  }, [map, layers, selection])

  useEffect(() => {
    if (!map || !marked || selection) return
    const element = document.createElement('span')
    element.className = styles.marker
    const marker = new maplibregl.Marker({ element }).setLngLat(marked).addTo(map)
    return () => {
      marker.remove()
    }
  }, [map, marked, selection])

  useEffect(() => {
    if (!map || !picked || second) return
    const card = document.getElementById('street-card')?.getBoundingClientRect()
    const panel = document.getElementById('map-panels')?.getBoundingClientRect()
    if (!card || !panel) return
    const pan = panToClear(map.project(picked), card, panel, window.innerWidth)
    if (pan) map.panBy(pan)
  }, [map, picked, second])

  // Say so when the layer on show starts at a closer zoom than this one.
  const from = Math.min(
    ...layers.filter((l) => visible.has(l.key) && !isOverlay(l.layer)).map((l) => l.layer.minzoom),
  )
  const [tooFar, setTooFar] = useState(false)
  useEffect(() => {
    if (!map) return
    const update = () => setTooFar(Number.isFinite(from) && map.getZoom() < from)
    update()
    map.on('zoom', update)
    return () => {
      map.off('zoom', update)
    }
  }, [map, from])

  // Clicks pick the street under the pointer; Enter picks the one at the centre.
  useEffect(() => {
    if (!map) return
    const canvas = map.getCanvas()
    const onClick = (event: maplibregl.MapMouseEvent) => {
      const { x, y } = event.point
      const drawn = [...visible].flatMap((key) => layerIds(map, key))
      const hit = map.queryRenderedFeatures(
        [
          [x - PICK_PIXELS, y - PICK_PIXELS],
          [x + PICK_PIXELS, y + PICK_PIXELS],
        ],
        { layers: drawn },
      )
      if (hit.length) onPick(event.lngLat.toArray())
    }
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Enter') onPick(map.getCenter().toArray())
    }
    map.on('click', onClick)
    canvas.addEventListener('keydown', onKey)
    return () => {
      map.off('click', onClick)
      canvas.removeEventListener('keydown', onKey)
    }
  }, [map, visible, onPick])

  return (
    <div className={styles.frame}>
      <div ref={container} className={styles.map} />
      <span className={styles.crosshair} aria-hidden="true" />
      {tooFar && !second && (
        <p className={styles.tooFar} role="status">
          {t(lang, 'map.zoomIn')}
        </p>
      )}
    </div>
  )
}
