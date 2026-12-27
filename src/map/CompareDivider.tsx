import type { KeyboardEvent, PointerEvent } from 'react'
import { t } from '../i18n/t.ts'
import type { Lang } from './basemap.ts'
import styles from './CompareDivider.module.css'

interface Props {
  lang: Lang
  /** Position of the divider, 0 to 100 % of the width. */
  position: number
  onMove: (position: number) => void
  left: string
  right: string
}

/** The free part of the map, in % of the width: between the panels, or all of it on a phone. */
function bounds(): [number, number] {
  const width = window.innerWidth
  const left = document.getElementById('street-card')?.getBoundingClientRect()
  const right = document.getElementById('map-panels')?.getBoundingClientRect()
  if (!left || !right || left.width > width * 0.6) return [0, 100]
  return [((left.right + 28) / width) * 100, ((right.left - 28) / width) * 100]
}
const clamp = (value: number) => {
  const [low, high] = bounds()
  return Math.min(high, Math.max(low, value))
}
const KEYS: Record<string, (p: number) => number> = {
  ArrowLeft: (p) => p - 2,
  ArrowRight: (p) => p + 2,
  Home: () => 0,
  End: () => 100,
}

/** The movable line between two maps, by pointer, touch or arrow keys. */
export function CompareDivider({ lang, position, onMove, left, right }: Props) {
  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (!event.currentTarget.hasPointerCapture(event.pointerId)) return
    onMove(clamp((event.clientX / window.innerWidth) * 100))
  }
  const onKeyDown = (event: KeyboardEvent) => {
    const next = KEYS[event.key]
    if (!next) return
    event.preventDefault()
    onMove(clamp(next(position)))
  }
  return (
    <div className={styles.divider} style={{ left: `${position}%` }}>
      <span className={styles.left}>{left}</span>
      <span className={styles.right}>{right}</span>
      <div
        className={styles.handle}
        role="slider"
        tabIndex={0}
        aria-label={t(lang, 'compare.slider')}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(position)}
        onPointerDown={(event) => event.currentTarget.setPointerCapture(event.pointerId)}
        onPointerMove={onPointerMove}
        onKeyDown={onKeyDown}
      >
        <span aria-hidden="true">◂ ▸</span>
      </div>
    </div>
  )
}
