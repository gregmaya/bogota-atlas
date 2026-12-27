// The places a measure walks to, such as schools, drawn over its map (ADR-0019). Which layer
// holds them is content (src/content/sites.json); they keep the file of the original data.
import {
  type ExpressionSpecification,
  type FilterSpecification,
  type LayerSpecification,
  type MapLayerMouseEvent,
  type Map as MapLibreMap,
  Popup,
} from 'maplibre-gl'
import content from '../content/sites.json'
import { INK } from '../etapas/ramps.ts'
import type { LoadedLayer, Text } from '../etapas/types.ts'
import type { Lang } from './basemap.ts'
import { type LayerWithStats, sourceOf } from './etapasLayers.ts'

type Condition = { field: string; in?: string[]; not?: string[]; min?: number }

export interface Sites {
  /** Key of the layer that holds them. */
  layer: string
  /** All must hold; the same places the measure used. */
  only?: Condition[]
  title: Text
  /** How the legend draws them. */
  shape: 'point' | 'line' | 'area'
  note?: Text
  /** What to say of one place: its name, from the first fields that hold one, and some figures. */
  tip?: { name: string[]; facts?: { field: string; label: Text }[] }
}

const SITES = content as Record<string, Sites>

export const sitesOf = (loaded?: Pick<LoadedLayer, 'key'>): Sites | undefined =>
  loaded && SITES[loaded.key]

const PAPER = '#ffffff'
const NAMES = ['area', 'edge', 'line-halo', 'line', 'point'].map((n) => `atlas-sites-${n}`)

export const siteFilter = (only: Condition[] = []): FilterSpecification => [
  'all',
  ...only.map(
    ({ field, in: values, not, min }) =>
      (values
        ? ['in', ['to-string', ['get', field]], ['literal', values]]
        : not
          ? ['!', ['in', ['to-string', ['get', field]], ['literal', not]]]
          : ['>=', ['to-number', ['get', field]], min ?? 0]) as ExpressionSpecification,
  ),
]

const byZoom = (far: number, near: number): ExpressionSpecification => [
  'interpolate',
  ['linear'],
  ['zoom'],
  11,
  far,
  16,
  near,
]

/** `holder` is the layer of the places, or nothing to take them away. */
export function showSites(
  map: MapLibreMap,
  sites: Sites | undefined,
  holder: LayerWithStats | undefined,
  labels: string | undefined,
) {
  for (const id of NAMES) if (map.getLayer(id)) map.removeLayer(id)
  if (!sites || !holder || !map.getSource(sourceOf(holder))) return
  const { layer } = holder
  const base = {
    source: sourceOf(holder),
    'source-layer': layer.source_layer ?? layer.id,
    filter: siteFilter(sites.only),
  }
  const line = (
    id: string,
    colour: string,
    width: ExpressionSpecification,
  ): LayerSpecification => ({
    ...base,
    id,
    type: 'line',
    paint: { 'line-color': colour, 'line-width': width },
  })
  const [area, edge, halo, stroke, point] = NAMES
  const specs: LayerSpecification[] =
    layer.geometry === 'point'
      ? [
          {
            ...base,
            id: point,
            type: 'circle',
            paint: {
              'circle-color': INK,
              'circle-radius': byZoom(2.4, 7),
              'circle-stroke-color': PAPER,
              'circle-stroke-width': byZoom(0.8, 2),
            },
          },
        ]
      : layer.geometry === 'line'
        ? [line(halo, PAPER, byZoom(3, 7)), line(stroke, INK, byZoom(1.4, 3))]
        : [
            { ...base, id: area, type: 'fill', paint: { 'fill-color': INK, 'fill-opacity': 0.22 } },
            line(edge, INK, byZoom(0.6, 1.6)),
          ]
  for (const spec of specs) map.addLayer(spec, labels)
}

/** Name the place under the pointer, or under a tap. Returns how to stop. */
export function nameSites(map: MapLibreMap, sites: Sites | undefined, lang: Lang): () => void {
  const { tip } = sites ?? {}
  if (!tip) return () => {}
  const look = {
    closeButton: false,
    closeOnClick: false,
    offset: 10,
    className: 'site',
  }
  let popup = new Popup(look)
  const show = (event: MapLayerMouseEvent) => {
    const about = event.features?.[0]?.properties
    const names = tip.name.map((field) => about?.[field]).filter(Boolean)
    if (!about || !names.length) return
    const box = document.createElement('div')
    const add = (tag: string, text: string) => {
      const line = document.createElement(tag)
      line.textContent = text // the producer's text, never read as HTML
      box.append(line)
    }
    add('strong', names.join(', '))
    for (const { field, label } of tip.facts ?? []) {
      const value = about[field]
      if (typeof value === 'number')
        add('div', `${label[lang]}: ${value.toLocaleString(lang === 'es' ? 'es-CO' : 'en')}`)
    }
    popup.remove()
    // To the right on the left half, so the side panel never covers it.
    const half = map.getContainer().clientWidth / 2
    popup = new Popup({ ...look, anchor: event.point.x < half ? 'left' : 'right' })
    popup.setLngLat(event.lngLat).setDOMContent(box).addTo(map)
  }
  const hide = () => popup.remove()
  const layers = [NAMES[0], NAMES[4]]
  for (const id of layers) {
    map.on('mousemove', id, show)
    map.on('click', id, show)
    map.on('mouseleave', id, hide)
  }
  map.on('movestart', hide)
  return () => {
    hide()
    map.off('movestart', hide)
    for (const id of layers) {
      map.off('mousemove', id, show)
      map.off('click', id, show)
      map.off('mouseleave', id, hide)
    }
  }
}
