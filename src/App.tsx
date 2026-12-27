import { useCallback, useEffect, useMemo, useState } from 'react'
import { loadFieldStats, loadLayers } from './etapas/load.ts'
import { type Lang, langFromSearch } from './map/basemap.ts'
import type { LayerWithStats } from './map/etapasLayers.ts'
import { Maps } from './map/Maps.tsx'
import { byGroup } from './etapas/style.ts'
import { siteRoot } from './map/siteRoot.ts'
import { buildEntries, isOverlay } from './panels/entries.ts'
import { Legend } from './panels/Legend.tsx'
import { MapPanel } from './panels/MapPanel.tsx'
import { Questions } from './panels/Questions.tsx'
import { type Found, Similar } from './panels/Similar.tsx'
import { Sources } from './panels/Sources.tsx'
import { isStreetLayer } from './street/profile.ts'
import { type SimilarMeta, loadSimilarMeta } from './similar/load.ts'
import { usePlace } from './street/usePlace.ts'
import styles from './App.module.css'
import {
  compareFromSearch,
  etapasFromSearch,
  labelsFromSearch,
  formatPoint,
  layersFromSearch,
  pointFromSearch,
  replaceParamInUrl,
} from './state/url.ts'

const search = window.location.search
const etapas = etapasFromSearch(search)
const dataRoot = new URL('data/', siteRoot()).href

export function App() {
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading')
  const [layers, setLayers] = useState<LayerWithStats[]>([])
  // One data layer at a time; Context outlines are overlays on top.
  const [active, setActive] = useState<string | null>(null)
  const [compare, setCompare] = useState<string | null>(null)
  const [overlays, setOverlays] = useState<Set<string>>(new Set())
  const [labels, setLabels] = useState(labelsFromSearch(search))
  const [lang, setLang] = useState(langFromSearch(search))
  // Phones only: the layer panel starts folded, so the map is visible.
  const [panelOpen, setPanelOpen] = useState(false)
  // The picked point; the questions are answered there.
  const [point, setPoint] = useState(pointFromSearch(search))
  const place = usePlace(point, layers, active)

  // "Streets like this one": offered when the build has its files.
  const [similarMeta, setSimilarMeta] = useState<SimilarMeta | null>(null)
  const [similar, setSimilar] = useState(new URLSearchParams(search).get('similar') === '1')
  const [found, setFound] = useState<Found[]>([])
  const [current, setCurrent] = useState<number | null>(null)
  const similarOpen = similar && similarMeta !== null

  const entries = useMemo(() => buildEntries(layers), [layers])

  useEffect(() => {
    document.documentElement.lang = lang
  }, [lang])

  useEffect(() => {
    loadLayers(dataRoot, etapas)
      .then((loaded) =>
        Promise.all(
          // One unreadable file leaves its layer out; the others still load.
          loaded.map((l) =>
            loadFieldStats(l)
              .then((stats) => [{ ...l, stats }])
              .catch((error: unknown) => {
                console.error(`Left out ${l.key}`, error)
                return []
              }),
          ),
        ).then((all) => all.flat()),
      )
      .then((withStats) => {
        const overlayKeys = new Set(withStats.filter((l) => isOverlay(l.layer)).map((l) => l.key))
        const data = withStats.filter((l) => !isOverlay(l.layer))
        const questions = byGroup(data.filter((l) => !l.variantOf)).map((l) => l.key)
        const fromUrl = layersFromSearch(search)
        setLayers(withStats)
        const other = compareFromSearch(search)
        setCompare(data.some((l) => l.key === other) ? other : null)
        if (fromUrl) {
          setActive(fromUrl.find((k) => questions.includes(k)) ?? null)
          setOverlays(new Set(fromUrl.filter((k) => overlayKeys.has(k))))
        } else {
          setActive(questions[0] ?? null)
        }
        setStatus('ready')
      })
      .catch((error: unknown) => {
        console.error('Could not load layers', error)
        setStatus('error')
      })
  }, [])

  useEffect(() => {
    loadSimilarMeta(dataRoot)
      .then(setSimilarMeta)
      .catch((error: unknown) => console.error('Could not read similar.json', error))
  }, [])

  const showSimilar = useCallback((on: boolean) => {
    setSimilar(on)
    setCurrent(null)
    if (!on) setFound([])
    replaceParamInUrl('similar', on ? '1' : null)
  }, [])

  const pick = useCallback((next: [number, number]) => {
    setCurrent(null)
    setPoint(next)
  }, [])

  // Keep ?layers= and ?compare= in step once loaded.
  useEffect(() => {
    if (status !== 'ready') return
    replaceParamInUrl('layers', [...(active ? [active] : []), ...overlays].join(','))
    replaceParamInUrl('compare', compare)
  }, [status, active, compare, overlays])

  // The exact point, so a shared link finds the same street and the same block again.
  useEffect(() => {
    replaceParamInUrl('at', point && formatPoint(point))
  }, [point])
  const street = place.status === 'ready' ? place.place.street : null

  const closePlace = useCallback(() => {
    setPoint(null)
    // Back to the map, where the place was picked.
    document.querySelector<HTMLElement>('.maplibregl-canvas')?.focus()
  }, [])

  const selection = useCallback(
    (layer?: LayerWithStats) =>
      layer && street && isStreetLayer(layer) ? { layer, id: street.id } : null,
    [street],
  )

  // Showing the layer that is already on the right swaps the two sides.
  const activate = useCallback(
    (key: string) => {
      if (key === compare) setCompare(active)
      setActive(key)
    },
    [active, compare],
  )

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

  const activeLayer = layers.find((l) => l.key === active)
  const compareLayer = layers.find((l) => l.key === compare)
  const visible = new Set([active, compare, ...overlays])

  return (
    <main>
      <Maps
        lang={lang}
        layers={layers}
        active={activeLayer}
        compare={compareLayer}
        overlays={overlays}
        labels={labels}
        selection={selection}
        picked={street?.point ?? point}
        marked={point}
        start={point}
        onPick={pick}
        places={found}
        current={current}
        onPlace={setCurrent}
      />
      {similarOpen ? (
        <Similar
          lang={lang}
          dataRoot={dataRoot}
          meta={similarMeta}
          layers={layers}
          state={place}
          current={current}
          onCurrent={setCurrent}
          onFound={setFound}
          onOpen={(at) => {
            showSimilar(false)
            setPoint(at)
          }}
          onBack={() => showSimilar(false)}
        />
      ) : (
        <Questions
          lang={lang}
          status={status}
          etapas={etapas}
          entries={entries}
          state={place}
          active={active}
          onActivate={activate}
          onClose={closePlace}
          onSimilar={similarMeta ? () => showSimilar(true) : undefined}
        />
      )}
      <div id="map-panels" className={styles.right} data-open={panelOpen}>
        <MapPanel
          lang={lang}
          entries={entries}
          active={active}
          compare={compare}
          overlays={overlays}
          labels={labels}
          onActivate={activate}
          onCompare={setCompare}
          onOverlay={toggleOverlay}
          onLabels={changeLabels}
          onLang={changeLang}
          open={panelOpen}
          onOpen={setPanelOpen}
        />
        <Legend
          lang={lang}
          active={activeLayer}
          compare={activeLayer && compareLayer}
          overlays={layers.filter((l) => overlays.has(l.key))}
        />
      </div>
      <Sources lang={lang} layers={layers.filter((l) => visible.has(l.key))} />
    </main>
  )
}
