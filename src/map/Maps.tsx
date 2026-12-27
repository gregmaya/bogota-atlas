import type * as maplibregl from 'maplibre-gl'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { layerName } from '../panels/entries.ts'
import type { Lang } from './basemap.ts'
import { CompareDivider } from './CompareDivider.tsx'
import type { LayerWithStats } from './etapasLayers.ts'
import { MapView, type MapViewProps } from './MapView.tsx'
import styles from './MapView.module.css'

interface Props extends Omit<MapViewProps, 'visible' | 'selection' | 'onMap' | 'second'> {
  lang: Lang
  active: LayerWithStats | undefined
  /** The layer right of the divider while comparing. */
  compare: LayerWithStats | undefined
  overlays: Set<string>
  /** The picked street, marked on each map whose layer has streets. */
  selection: (layer: LayerWithStats | undefined) => MapViewProps['selection']
}

type Map = maplibregl.Map

/** One map, or two that move together under a divider (docs/style.md, Compare). */
export function Maps({ active, compare, overlays, selection, ...rest }: Props) {
  const [position, setPosition] = useState(50)
  const [first, setFirst] = useState<Map | null>(null)
  const [second, setSecond] = useState<Map | null>(null)

  // Whichever map moves takes the other along.
  useEffect(() => {
    if (!first || !second) return
    let following = false
    const follow = (from: Map, to: Map) => () => {
      if (following) return
      following = true
      to.jumpTo({
        center: from.getCenter(),
        zoom: from.getZoom(),
        bearing: from.getBearing(),
        pitch: from.getPitch(),
      })
      following = false
    }
    const forward = follow(first, second)
    const back = follow(second, first)
    forward()
    first.on('move', forward)
    second.on('move', back)
    return () => {
      first.off('move', forward)
      second.off('move', back)
    }
  }, [first, second])

  const shown = useCallback(
    (layer?: LayerWithStats) => new Set([...(layer ? [layer.key] : []), ...overlays]),
    [overlays],
  )
  const left = useMemo(() => shown(active), [shown, active])
  const right = useMemo(() => shown(compare), [shown, compare])
  const leftSelection = useMemo(() => selection(active), [selection, active])
  const rightSelection = useMemo(() => selection(compare), [selection, compare])

  return (
    <>
      <MapView {...rest} visible={left} selection={leftSelection} onMap={setFirst} />
      {active && compare && (
        <>
          <div className={styles.frame} style={{ clipPath: `inset(0 0 0 ${position}%)` }}>
            <MapView
              {...rest}
              second
              visible={right}
              selection={rightSelection}
              onMap={setSecond}
            />
          </div>
          <CompareDivider
            lang={rest.lang}
            position={position}
            onMove={setPosition}
            left={
              compare.variantOf === active.key && active.layer.versus
                ? active.layer.versus.own[rest.lang]
                : layerName(rest.lang, active)
            }
            right={layerName(rest.lang, compare)}
          />
        </>
      )}
    </>
  )
}
