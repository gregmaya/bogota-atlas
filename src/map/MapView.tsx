import * as maplibregl from 'maplibre-gl'
import 'maplibre-gl/dist/maplibre-gl.css'
import { useEffect, useRef, useState } from 'react'
import config from '../../atlas.config.json'
import { t } from '../i18n/t.ts'
import { isOverlay } from '../panels/entries.ts'
import { basemapLayers, type Lang } from './basemap.ts'
import { addProtocol, buildStyle } from './baseStyle.ts'
import {
  addEtapasLayers,
  applyLayerState,
  applyOpacity,
  layerIds,
  type LayerWithStats,
} from './etapasLayers.ts'
import { isStreetLayer } from '../street/profile.ts'
import { panToClear } from './reveal.ts'
import { nameSites, showSites, sitesOf } from './sites.ts'
import { showSelection } from './selection.ts'
import { type Outlines, showOutlines } from './similar.ts'
import styles from './MapView.module.css'

const [west, south, east, north] = config.basemap.bounds

/** Street layers start at zoom 11. */
const OPENING_ZOOM = 11
const CENTRE: [number, number] = [-74.09, 4.65]

/** Points to bring into view. `gentle` leaves a view that already shows them well. */
export interface Focus {
  points: [number, number][]
  gentle: boolean
}

export interface MapViewProps {
  lang: Lang
  layers: LayerWithStats[]
  visible: Set<string>
  /** How strongly the data is drawn: 0 hides it, null leaves each layer's own default. */
  opacity: number | null
  /** Whether to draw the places the data on show leads to, such as schools. */
  sites: boolean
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
  /** Streets found to be like the picked one, and the one being looked at. */
  places: { id: string; point: [number, number] }[]
  current: number | null
  onPlace: (index: number) => void
  /** What to outline while similar streets are open, on which network, and what to bring into view. */
  outlines: Outlines | null
  network: string | undefined
  focus: Focus | null
  /** The right-hand map of a comparison: follows the first, so it leaves the URL alone. */
  second?: boolean
  /** The map once loaded, null when it goes. */
  onMap: (map: maplibregl.Map | null) => void
}

const PLACE_ZOOM = 16
/** Narrower than this is a phone, as in the stylesheets. */
const PHONE = 768
/** Height of the top bar (--bar in src/styles/tokens.css). */
const BAR = 56

/** Pixels of the map hidden by the card and the panels: at the sides, or above and below on a phone. */
function covered() {
  const card = document.getElementById('street-card')?.getBoundingClientRect()
  const panel = document.getElementById('map-panels')?.getBoundingClientRect()
  const locked = document.getElementById('locked-map')?.getBoundingClientRect()
  if (!card || !panel) return { top: 0, left: 0, right: 0, bottom: 0 }
  return window.innerWidth < PHONE
    ? {
        top: panel.bottom,
        left: 0,
        right: locked ? window.innerWidth - locked.left : 0,
        bottom: window.innerHeight - card.top,
      }
    : {
        top: BAR,
        left: card.right,
        right: window.innerWidth - panel.left,
        bottom: locked ? window.innerHeight - locked.top : 0,
      }
}

/** The map, created once per language and driven imperatively (ADR-0001). */
export function MapView({
  lang,
  layers,
  visible,
  opacity,
  sites,
  labels,
  selection,
  picked,
  marked,
  start,
  onPick,
  places,
  current,
  onPlace,
  outlines,
  network,
  focus,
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
    addProtocol()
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
      // On a phone the card covers the lower half, so the south needs room to move above it.
      maxBounds: [
        [west, window.innerWidth < PHONE ? south - 0.4 : south],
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
    if (map) applyOpacity(map, layers, opacity)
  }, [map, layers, opacity])

  useEffect(() => {
    if (!map) return
    const wanted = sites
      ? sitesOf(layers.find((l) => visible.has(l.key) && !isOverlay(l.layer)))
      : undefined
    const holder = layers.find((l) => l.key === wanted?.layer)
    showSites(map, wanted, holder, basemapLayers(lang).labels[0]?.id)
    return nameSites(map, holder && wanted, lang)
  }, [map, lang, layers, visible, sites])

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
    if (!map || !picked || second || places.length) return
    const card = document.getElementById('street-card')?.getBoundingClientRect()
    const panel = document.getElementById('map-panels')?.getBoundingClientRect()
    if (!card || !panel) return
    const pan = panToClear(map.project(picked), card, panel, window.innerWidth)
    if (pan) map.panBy(pan)
  }, [map, picked, second, places])

  // A dot on each similar street, since a block is too short to see across the city.
  useEffect(() => {
    if (!map || !places.length) return
    const markers = places.map(({ point }, i) => {
      const element = document.createElement('button')
      element.type = 'button'
      element.tabIndex = -1 // the list beside the map offers the same by keyboard
      element.className = styles.place
      element.setAttribute('aria-hidden', 'true')
      element.dataset.on = String(i === current)
      element.addEventListener('click', (event) => {
        event.stopPropagation() // not a pick on the map underneath
        onPlace(i)
      })
      return new maplibregl.Marker({ element }).setLngLat(point).addTo(map)
    })
    return () => markers.forEach((m) => m.remove())
  }, [map, places, current, onPlace])

  useEffect(() => {
    if (!map) return
    const onNetwork = layers.filter((l) => isStreetLayer(l) && l.layer.network_version === network)
    const drawn = onNetwork.find((l) => visible.has(l.key))
    const above = [...visible].flatMap((key) => layerIds(map, key))
    showOutlines(map, outlines, drawn ?? onNetwork[0], above, basemapLayers(lang).labels[0]?.id)
  }, [map, lang, layers, visible, network, outlines])

  useEffect(() => {
    if (!map || second || !focus?.points.length) return
    const { top, left, right, bottom } = covered()
    const bounds = new maplibregl.LngLatBounds()
    for (const point of focus.points) bounds.extend(point)
    const edge = window.innerWidth < PHONE ? 24 : 40
    const camera = map.cameraForBounds(bounds, {
      padding: { top: top + edge, right: right + edge, bottom: bottom + edge, left: left + edge },
      maxZoom: PLACE_ZOOM,
    })
    if (!camera) return
    if (focus.gentle && map.getZoom() > (camera.zoom ?? 0) - 1.5) {
      const { clientWidth, clientHeight } = map.getContainer()
      const clear = focus.points.every((point) => {
        const { x, y } = map.project(point)
        return x > left && x < clientWidth - right && y > top && y < clientHeight - bottom
      })
      if (clear) return
    }
    map.easeTo(camera)
  }, [map, focus, second])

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

  // A click picks that place, whatever is drawn there; Enter picks the one at the centre.
  useEffect(() => {
    if (!map) return
    const canvas = map.getCanvas()
    const onClick = (event: maplibregl.MapMouseEvent) => onPick(event.lngLat.toArray())
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Enter') onPick(map.getCenter().toArray())
    }
    map.on('click', onClick)
    canvas.addEventListener('keydown', onKey)
    return () => {
      map.off('click', onClick)
      canvas.removeEventListener('keydown', onKey)
    }
  }, [map, onPick])

  return (
    <div className={styles.frame}>
      <div ref={container} className={styles.map} />
      <span className={styles.crosshair} aria-hidden="true" />
      {/* Similar streets are shown by their places, so the layer behind them can stay out of reach. */}
      {tooFar && !second && !outlines && (
        <p className={styles.tooFar} role="status">
          {t(lang, 'map.zoomIn')}
        </p>
      )}
    </div>
  )
}
