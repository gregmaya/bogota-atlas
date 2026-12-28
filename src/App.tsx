import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { type Arrived, arrive } from './etapas/arrive.ts'
import { loadFieldStats, loadLayers } from './etapas/load.ts'
import type { LoadedLayer } from './etapas/types.ts'
import { Home } from './home/Home.tsx'
import { type Lang, langFromSearch } from './map/basemap.ts'
import { type LayerWithStats, defaultOpacity } from './map/etapasLayers.ts'
import { LockedMap } from './map/LockedMap.tsx'
import { Maps } from './map/Maps.tsx'
import { siteRoot } from './map/siteRoot.ts'
import { buildEntries, isOverlay } from './panels/entries.ts'
import { Explore } from './panels/Explore.tsx'
import { Legend } from './panels/Legend.tsx'
import { MapPanel } from './panels/MapPanel.tsx'
import { type Part, datasetsOf, insightsOf, itemsOf, latest, partOf } from './panels/parts.ts'
import { type OnMap, Similar } from './panels/Similar.tsx'
import { Sources } from './panels/Sources.tsx'
import { SuggestDialog } from './panels/Suggest.tsx'
import type { Kind } from './panels/suggest.ts'
import { TopBar } from './panels/TopBar.tsx'
import { type SimilarMeta, loadSimilarMeta } from './similar/load.ts'
import { isStreetLayer } from './street/profile.ts'
import { usePlace } from './street/usePlace.ts'
import styles from './App.module.css'
import {
  type Page,
  compareFromSearch,
  etapasFromSearch,
  formatPoint,
  labelsFromSearch,
  layersFromSearch,
  opacityFromSearch,
  pageFromSearch,
  pointFromSearch,
  replaceParamInUrl,
} from './state/url.ts'

const search = window.location.search
const etapas = etapasFromSearch(search)
const dataRoot = new URL('data/', siteRoot()).href

/** A street to try the search with: Carrera 22, in Teusaquillo. */
const EXAMPLE: [number, number] = [-74.06174, 4.670081]

/** One empty list, so the map sees no change. */
const NONE: OnMap['found'] = []

const firstPage = (): Page => {
  const page = pageFromSearch(window.location.search)
  // Corrected once the layers are known.
  return page === 'map' ? 'data' : page
}

export function App() {
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading')
  const [page, setPage] = useState(firstPage)
  /** Every layer in this build; `layers` holds the ones whose file has answered so far. */
  const [catalogue, setCatalogue] = useState<LoadedLayer[]>([])
  const [layers, setLayers] = useState<LayerWithStats[]>([])
  /** The layers a place is read from, once there are enough; `complete` when none is to come. */
  const [known, setKnown] = useState<LayerWithStats[]>([])
  const [complete, setComplete] = useState(false)
  // One data layer at a time; Context outlines are overlays on top.
  const [active, setActive] = useState<string | null>(null)
  const [compare, setCompare] = useState<string | null>(null)
  const [overlays, setOverlays] = useState<Set<string>>(new Set())
  const [labels, setLabels] = useState(labelsFromSearch(search))
  const [lang, setLang] = useState(langFromSearch(search))
  // Null until the reader moves it: each kind of layer has its own default.
  const [opacity, setOpacity] = useState(opacityFromSearch(search))
  const [dataOn, setDataOn] = useState(true)
  const [sites, setSites] = useState(true)
  // Phones only: the layer panel starts folded, so the map is visible.
  const [panelOpen, setPanelOpen] = useState(false)
  const [suggesting, setSuggesting] = useState<Kind | null>(null)
  // The picked point; every layer is read there.
  const [point, setPoint] = useState(pointFromSearch(search))
  const place = usePlace(point, known, active)

  // "Streets like this one": offered when the build has its files.
  const [similarMeta, setSimilarMeta] = useState<SimilarMeta | null>(null)
  const [similar, setSimilar] = useState(new URLSearchParams(search).has('similar'))
  const [onMap, setOnMap] = useState<OnMap | null>(null)
  const [current, setCurrent] = useState<number | null>(null)
  const similarOpen = similar && similarMeta !== null

  const entries = useMemo(() => buildEntries(catalogue), [catalogue])
  const datasets = useMemo(() => datasetsOf(entries), [entries])
  const insights = useMemo(() => insightsOf(entries, datasets), [entries, datasets])

  useEffect(() => {
    document.documentElement.lang = lang
  }, [lang])

  /**
   * Show what an address asks for: on opening, and with the browser's back and forward.
   * Returns the keys of the layers on show.
   */
  const showAddress = useCallback((all: LoadedLayer[]) => {
    const { search: now } = window.location
    const asked = pageFromSearch(now)
    const known = buildEntries(all)
    const data = all.filter((l) => !isOverlay(l.layer))
    const keys = layersFromSearch(now) ?? []
    const shown = keys.find((k) => data.some((l) => l.key === k && !l.variantOf)) ?? null
    const looking = new URLSearchParams(now).has('similar')
    const old = asked === 'map' || asked === 'home'
    const part = !old ? asked : !shown && looking ? 'insights' : partOf(shown, known)
    const other = compareFromSearch(now)
    setPage(asked === 'home' ? 'home' : part)
    const first = shown ?? firstOf(part, known)
    setActive(first)
    setCompare(data.some((l) => l.key === other) ? other : null)
    setOverlays(new Set(keys.filter((k) => all.some((l) => l.key === k && isOverlay(l.layer)))))
    setPoint(pointFromSearch(now))
    setSimilar(looking)
    setOnMap(null)
    setCurrent(null)
    return new Set([first, other, ...keys])
  }, [])

  useEffect(() => {
    loadLayers(dataRoot, etapas)
      .then((loaded) => {
        setCatalogue(loaded)
        const shown = showAddress(loaded)
        return arrive(loaded, {
          read: async (l): Promise<LayerWithStats> => ({ ...l, stats: await loadFieldStats(l) }),
          first: (l) => shown.has(l.key),
          anchor: loaded.find(isStreetLayer),
          // One unreadable file leaves its layer out; the others still load.
          onFail: (l, error) => console.error(`Left out ${l.key}`, error),
          onArrive: (now: Arrived<LayerWithStats>) => {
            setLayers(now.layers)
            if (now.place) setKnown(now.layers)
            if (now.complete) setCatalogue(now.layers)
            setComplete(now.complete)
            setStatus('ready')
          },
        })
      })
      .catch((error: unknown) => {
        console.error('Could not load layers', error)
        setStatus('error')
      })
    loadSimilarMeta(dataRoot)
      .then(setSimilarMeta)
      .catch((error: unknown) => console.error('Could not read similar.json', error))
  }, [showAddress])

  useEffect(() => {
    const back = () => void showAddress(catalogue)
    window.addEventListener('popstate', back)
    return () => window.removeEventListener('popstate', back)
  }, [catalogue, showAddress])

  const showSimilar = useCallback((on: boolean) => {
    setSimilar(on)
    setCurrent(null)
    if (!on) setOnMap(null)
    replaceParamInUrl('similar', on ? '1' : null)
  }, [])

  // Keep the address in step with the map, once loaded. The homepage has none of these.
  const onMapPage = page !== 'home'
  useEffect(() => {
    if (status !== 'ready' || !onMapPage) return
    replaceParamInUrl('part', page)
    replaceParamInUrl('layers', [...(active ? [active] : []), ...overlays].join(','))
    replaceParamInUrl('compare', compare)
    replaceParamInUrl('opacity', opacity === null ? null : String(Math.round(opacity * 100)))
    // The exact point, so a shared link finds the same street and the same block again.
    replaceParamInUrl('at', point && formatPoint(point))
  }, [status, onMapPage, page, active, compare, overlays, opacity, point])
  const street = place.status === 'ready' ? place.place.street : null

  const closePlace = useCallback(() => {
    setPoint(null)
    // Back to the map, where the place was picked.
    document.querySelector<HTMLElement>('.maplibregl-canvas')?.focus()
  }, [])

  const selection = useCallback(
    (layer?: LayerWithStats) =>
      layer && street && !onMap && isStreetLayer(layer) ? { layer, id: street.id } : null,
    [street, onMap],
  )

  // Showing the layer that is already on the right swaps the two sides.
  const activate = useCallback(
    (key: string) => {
      if (key === compare) setCompare(active)
      setActive(key)
      setPage(partOf(key, entries))
      setDataOn(true)
    },
    [active, compare, entries],
  )

  /** The layer each part showed last, to come back to. */
  const last = useRef<Partial<Record<Part, string>>>({})
  const go = useCallback(
    (next: Page, key?: string) => {
      if (page !== 'home' && active) last.current[page] = active
      if (next === page && !key) return
      setSimilar(false)
      setOnMap(null)
      setCurrent(null)
      const { pathname } = window.location
      const base = new URLSearchParams(lang === 'en' ? { lang } : {})
      if (next === 'home') {
        setPoint(null)
        setCompare(null)
      } else {
        base.set('part', next)
        const shown = key ?? last.current[next] ?? firstOf(next, entries)
        if (shown !== active) setCompare(null)
        setActive(shown)
      }
      const text = base.toString()
      const { hash } = window.location
      const from = next === 'home' || page === 'home' ? '' : hash
      window.history.pushState(null, '', pathname + (text ? `?${text}` : '') + from)
      setPage(next)
      if (next === 'home') window.scrollTo(0, 0)
    },
    [page, active, lang, entries],
  )

  const toggleOverlay = useCallback((key: string) => {
    setOverlays((now) => {
      const next = new Set(now)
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
  const strength = dataOn ? opacity : 0

  const bar = (
    <TopBar
      lang={lang}
      page={page}
      onPage={go}
      onSuggest={() => setSuggesting('idea')}
      onLang={changeLang}
    />
  )
  const dialog = suggesting && (
    <SuggestDialog lang={lang} kind={suggesting} onClose={() => setSuggesting(null)} />
  )

  if (page === 'home') {
    return (
      <>
        {bar}
        <Home
          lang={lang}
          datasets={datasets}
          insights={insights}
          layers={catalogue}
          similar={similarMeta !== null}
          onLang={changeLang}
          onOpen={go}
          onExample={() => {
            go('insights')
            setPoint(EXAMPLE)
            setSimilar(true)
          }}
          onCompare={(raw, streets) => {
            go('data', raw)
            setCompare(streets)
          }}
        />
        {dialog}
      </>
    )
  }

  return (
    <main className={styles.map}>
      {bar}
      <Maps
        lang={lang}
        layers={layers}
        active={activeLayer}
        compare={compareLayer}
        overlays={overlays}
        opacity={strength}
        sites={sites && !similarOpen}
        labels={labels}
        selection={selection}
        picked={street?.point ?? point}
        marked={onMap?.middle ?? point}
        start={point}
        onPick={setPoint}
        places={onMap?.found ?? NONE}
        outlines={onMap?.outlines ?? null}
        network={similarMeta?.network_version}
        focus={onMap?.focus ?? null}
        current={current}
        onPlace={setCurrent}
      />
      {similarOpen && onMap && (
        <LockedMap
          lang={lang}
          layers={layers}
          active={activeLayer}
          opacity={strength}
          labels={labels}
          outlines={onMap.outlines}
          network={similarMeta.network_version}
          points={onMap.chosen}
        />
      )}
      {similarOpen ? (
        <Similar
          lang={lang}
          dataRoot={dataRoot}
          meta={similarMeta}
          layers={known}
          state={place}
          point={point}
          current={current}
          onCurrent={setCurrent}
          onMap={setOnMap}
          onOpen={(at) => {
            showSimilar(false)
            setPoint(at)
          }}
          onBack={() => showSimilar(false)}
          onWrong={() => setSuggesting('street')}
        />
      ) : (
        <Explore
          lang={lang}
          part={page}
          status={status}
          complete={complete}
          etapas={etapas}
          preview={catalogue.some((l) => l.channel === 'preview')}
          datasets={datasets}
          insights={insights}
          state={place}
          active={active}
          compare={compare}
          onActivate={activate}
          onCompare={setCompare}
          onClose={closePlace}
          onSuggest={() => setSuggesting('idea')}
          onSimilar={similarMeta ? () => showSimilar(true) : undefined}
        />
      )}
      <div
        id="map-panels"
        className={styles.right}
        data-open={panelOpen}
        data-similar={similarOpen}
      >
        <MapPanel
          lang={lang}
          entries={entries}
          active={active}
          compare={compare}
          overlays={overlays}
          labels={labels}
          dataOn={dataOn}
          onData={setDataOn}
          opacity={opacity ?? (activeLayer ? defaultOpacity(activeLayer) : 1)}
          onOpacity={setOpacity}
          sites={sites}
          onSites={setSites}
          onActivate={activate}
          onCompare={setCompare}
          onOverlay={toggleOverlay}
          onLabels={changeLabels}
          open={panelOpen}
          onOpen={setPanelOpen}
        />
        <Legend
          lang={lang}
          active={activeLayer}
          sites={sites && !similarOpen}
          compare={activeLayer && compareLayer}
          overlays={layers.filter((l) => overlays.has(l.key))}
        />
      </div>
      <Sources lang={lang} layers={layers.filter((l) => visible.has(l.key))} />
      {dialog}
    </main>
  )
}

/** The layer a part opens with: its first dataset as published, or its first insight. */
function firstOf(part: Part, entries: ReturnType<typeof buildEntries>): string | null {
  const datasets = datasetsOf(entries)
  const entry =
    part === 'data' ? datasets.flatMap(itemsOf)[0] : insightsOf(entries, datasets)[0]?.entry
  return entry ? latest(entry).key : null
}
