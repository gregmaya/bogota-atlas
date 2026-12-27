import { useMemo } from 'react'
import { plainOf } from '../etapas/plain.ts'
import { MUTED } from '../etapas/ramps.ts'
import type { EtapasLayer } from '../etapas/types.ts'
import { t } from '../i18n/t.ts'
import type { Lang } from '../map/basemap.ts'
import type { LayerWithStats } from '../map/etapasLayers.ts'
import { formatParameter } from './entries.ts'
import { legendFor } from './legend.ts'
import styles from './Legend.module.css'

interface Props {
  lang: Lang
  /** The one visible data layer, if any. */
  active?: LayerWithStats
  /** Visible Context outlines. */
  overlays: LayerWithStats[]
}

/** Legend for the visible layers, bottom of the right column (docs/style.md, Panels). */
export function Legend({ lang, active, overlays }: Props) {
  const legend = useMemo(() => (active ? legendFor(active.layer, active.stats) : null), [active])
  if (!legend && !overlays.length) return null

  return (
    <section className={styles.legend} aria-label={t(lang, 'legend.title')}>
      {legend && (
        <div className={styles.block}>
          <h2 className={styles.title}>
            {((active && plainOf(active)?.title) ?? legend.title)[lang]}
            {legend.parameter && (
              <code className={styles.parameter}>
                {formatParameter(legend.parameter.value, legend.parameter.unit)}
              </code>
            )}
          </h2>

          {legend.kind === 'sequential' && (
            <>
              <div className={styles.bar} aria-hidden="true">
                {legend.classes.map((c, i) => (
                  <span key={i} style={{ background: c.colour }} />
                ))}
              </div>
              <div className={styles.ends}>
                <span>{t(lang, 'legend.low')}</span>
                <span>{t(lang, 'legend.high')}</span>
              </div>
              {legend.method && (
                <p className={styles.note}>{t(lang, `legend.method.${legend.method}`)}</p>
              )}
              {!legend.fromProducer && <p className={styles.note}>{t(lang, 'legend.evenSteps')}</p>}
            </>
          )}

          {legend.kind === 'categorical' && (
            <ul className={styles.items}>
              {legend.items.map((item) => (
                <li key={String(item.value)}>
                  <Swatch geometry={legend.geometry} colour={item.colour} />
                  <code>{item.value}</code>
                </li>
              ))}
            </ul>
          )}

          <ul className={styles.items}>
            {legend.muted && (
              <li>
                <Swatch geometry={legend.geometry} colour={MUTED} />
                <span>{legend.muted[lang]}</span>
              </li>
            )}
            <li>
              <Swatch geometry={legend.geometry} noData />
              <span>{t(lang, 'legend.noData')}</span>
            </li>
          </ul>
        </div>
      )}

      {overlays.length > 0 && (
        <ul className={`${styles.items} ${legend ? styles.separated : ''}`}>
          {overlays.map(({ key, layer }) => (
            <li key={key}>
              <span className={styles.outline} data-dash={Boolean(layer.style.dash)} />
              <span>{layer.title[lang]}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

/** A small sample drawn like the map draws it: area, line or point. */
function Swatch({
  geometry,
  colour,
  noData = false,
}: {
  geometry: EtapasLayer['geometry']
  colour?: string
  noData?: boolean
}) {
  return (
    <span
      className={styles.swatch}
      data-geometry={geometry}
      data-no-data={noData}
      style={colour ? ({ '--swatch': colour } as React.CSSProperties) : undefined}
      aria-hidden="true"
    />
  )
}
