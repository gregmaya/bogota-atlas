import { useCallback, useEffect, useMemo, useState } from 'react'
import { loadFieldStats, loadLayers } from './etapas/load.ts'
import { type Lang, langFromSearch } from './map/basemap.ts'
import type { LayerWithStats } from './map/etapasLayers.ts'
import { MapView } from './map/MapView.tsx'
import { siteRoot } from './map/siteRoot.ts'
import { buildEntries, isOverlay } from './panels/entries.ts'
import { LayerPanel } from './panels/LayerPanel.tsx'
import { Legend } from './panels/Legend.tsx'
import { Sources } from './panels/Sources.tsx'
import { StreetCard } from './panels/StreetCard.tsx'
import { isStreetLayer } from './street/profile.ts'
import { useStreet } from './street/useStreet.ts'
import styles from './App.module.css'
import {
  etapasFromSearch,
  labelsFromSearch,
  formatPoint,
  layersFromSearch,
  pointFromSearch,
  replaceParamInUrl,
} from './state/url.ts'

const search = window.location.search
const etapas = etapasFromSearch(search)

export function App() {
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading')
  const [layers, setLayers] = useState<LayerWithStats[]>([])
  // One data layer at a time; Context outlines are overlays on top.
  const [active, setActive] = useState<string | null>(null)
  const [overlays, setOverlays] = useState<Set<string>>(new Set())
  const [labels, setLabels] = useState(labelsFromSearch(search))
  const [lang, setLang] = useState(langFromSearch(search))
  // Phones only: the layer panel starts folded, so the map is visible.
  const [panelOpen, setPanelOpen] = useState(false)
  // The picked point; the street card reads the street nearest to it.
  const [point, setPoint] = useState(pointFromSearch(search))
  const street = useStreet(point, layers, active)

  const entries = useMemo(() => buildEntries(layers), [layers])

  useEffect(() => {
    document.documentElement.lang = lang
  }, [lang])

  useEffect(() => {
    const dataRoot = new URL('data/', siteRoot()).href
    loadLayers(dataRoot, etapas)
      .then((loaded) =>
        Promise.all(loaded.map(async (l) => ({ ...l, stats: await loadFieldStats(l) }))),
      )
      .then((withStats) => {
        const overlayKeys = new Set(withStats.filter((l) => isOverlay(l.layer)).map((l) => l.key))
        const dataKeys = withStats.filter((l) => !isOverlay(l.layer)).map((l) => l.key)
        const fromUrl = layersFromSearch(search)
        setLayers(withStats)
        if (fromUrl) {
          setActive(fromUrl.find((k) => dataKeys.includes(k)) ?? null)
          setOverlays(new Set(fromUrl.filter((k) => overlayKeys.has(k))))
        } else {
          setActive(dataKeys[0] ?? null)
        }
        setStatus('ready')
      })
      .catch((error: unknown) => {
        console.error('Could not load layers', error)
        setStatus('error')
      })
  }, [])

  // Keep ?layers= in step once loaded.
  useEffect(() => {
    if (status !== 'ready') return
    replaceParamInUrl('layers', [...(active ? [active] : []), ...overlays].join(','))
  }, [status, active, overlays])

  // The URL keeps the point on the street itself, so a shared link finds it again.
  const onStreet = street.status === 'ready' ? street.street : null
  useEffect(() => {
    if (!point) replaceParamInUrl('at', null)
    else if (onStreet) replaceParamInUrl('at', formatPoint(onStreet.point))
  }, [point, onStreet])

  const closeStreet = useCallback(() => {
    setPoint(null)
    // Back to the map, where the street was picked.
    document.querySelector<HTMLElement>('.maplibregl-canvas')?.focus()
  }, [])

  const selection = useMemo(() => {
    const layer = layers.find((l) => l.key === active)
    return layer && onStreet && isStreetLayer(layer) ? { layer, id: onStreet.id } : null
  }, [layers, active, onStreet])

  const toggleOverlay = useCallback((key: string) => {
    setOverlays((current) => {
      const next = new Set(current)
      if (next.has(key)) next.delete(key)
      else next.add(key)
      return next
    })
  }, [])

  // Spanish is the default, so it leaves no trace in the URL (ADR-0004).
  const changeLang = useCallback((next: Lang) => {
    setLang(next)
    replaceParamInUrl('lang', next === 'en' ? 'en' : null)
  }, [])

  const changeLabels = useCallback((on: boolean) => {
    setLabels(on)
    replaceParamInUrl('labels', on ? null : '0')
  }, [])

  const visible = useMemo(
    () => new Set([...(active ? [active] : []), ...overlays]),
    [active, overlays],
  )

  return (
    <main>
      <MapView
        lang={lang}
        layers={layers}
        visible={visible}
        labels={labels}
        selection={selection}
        picked={onStreet?.point ?? null}
        start={point}
        onPick={setPoint}
      />
      <StreetCard
        lang={lang}
        state={street}
        active={active}
        onActivate={setActive}
        onClose={closeStreet}
      />
      <div id="map-panels" className={styles.right} data-open={panelOpen}>
        <LayerPanel
          lang={lang}
          etapas={etapas}
          status={status}
          entries={entries}
          active={active}
          overlays={overlays}
          labels={labels}
          onActivate={setActive}
          onOverlay={toggleOverlay}
          onLabels={changeLabels}
          onLang={changeLang}
          open={panelOpen}
          onOpen={setPanelOpen}
        />
        <Legend
          lang={lang}
          active={layers.find((l) => l.key === active)}
          overlays={layers.filter((l) => overlays.has(l.key))}
        />
      </div>
      <Sources lang={lang} layers={layers.filter((l) => visible.has(l.key))} />
    </main>
  )
}
