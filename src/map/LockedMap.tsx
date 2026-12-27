import * as maplibregl from 'maplibre-gl'
import { useEffect, useMemo, useRef, useState } from 'react'
import { t } from '../i18n/t.ts'
import type { LngLat } from '../street/geo.ts'
import { isStreetLayer } from '../street/profile.ts'
import { streetViewUrl } from '../street/streetView.ts'
import { addProtocol, buildStyle } from './baseStyle.ts'
import { type Lang, basemapLayers } from './basemap.ts'
import {
  type LayerWithStats,
  addEtapasLayers,
  applyLayerState,
  applyOpacity,
  layerIds,
} from './etapasLayers.ts'
import { type Outlines, showOutlines } from './similar.ts'
import styles from './LockedMap.module.css'

/** The chosen street in a small window that stays put while the big map visits the others. */
export function LockedMap({
  lang,
  layers,
  active,
  opacity,
  labels,
  outlines,
  network,
  points,
}: {
  lang: Lang
  layers: LayerWithStats[]
  active: LayerWithStats | undefined
  opacity: number | null
  labels: boolean
  outlines: Outlines
  network: string
  /** The chosen blocks: the window fits them. */
  points: LngLat[]
}) {
  const container = useRef<HTMLDivElement>(null)
  const start = useRef(points)
  const [built, setBuilt] = useState<{ map: maplibregl.Map; lang: Lang } | null>(null)
  const map = built?.lang === lang ? built.map : null

  useEffect(() => {
    if (!container.current) return
    addProtocol()
    const instance = new maplibregl.Map({
      container: container.current,
      style: buildStyle(lang),
      center: start.current[start.current.length >> 1],
      zoom: 16,
      interactive: false,
      attributionControl: false, // the big map carries the credits
    })
    instance.once('load', () => setBuilt({ map: instance, lang }))
    return () => {
      setBuilt(null)
      instance.remove()
    }
  }, [lang])

  const onNetwork = useMemo(
    () => layers.find((l) => isStreetLayer(l) && l.layer.network_version === network),
    [layers, network],
  )
  useEffect(() => {
    if (!map) return
    const before = basemapLayers(lang).labels
    // Only what this window draws, so it costs little beside the big map.
    const drawn = [active, onNetwork].filter((l) => l !== undefined)
    addEtapasLayers(map, drawn, before[0]?.id)
    applyLayerState(map, new Set(active ? [active.key] : []))
    applyOpacity(map, drawn, opacity)
    for (const { id } of before) {
      if (map.getLayer(id)) map.setLayoutProperty(id, 'visibility', labels ? 'visible' : 'none')
    }
    const own = { ...outlines, matches: [], line: [] }
    const above = active ? layerIds(map, active.key) : []
    showOutlines(map, own, onNetwork, above, before[0]?.id)
  }, [map, lang, active, onNetwork, opacity, labels, outlines])

  useEffect(() => {
    if (!map || !points.length) return
    const bounds = new maplibregl.LngLatBounds()
    for (const point of points) bounds.extend(point)
    map.fitBounds(bounds, { padding: 36, maxZoom: 16.5, animate: false })
  }, [map, points])

  return (
    <aside id="locked-map" className={styles.window} aria-label={t(lang, 'similar.locked')}>
      <div ref={container} className={styles.map} />
      <p className={styles.caption}>
        <strong>{t(lang, 'similar.yours')}</strong>
        <a href={streetViewUrl(points[points.length >> 1])} target="_blank" rel="noreferrer">
          {t(lang, 'street.view')} ↗
        </a>
      </p>
    </aside>
  )
}
