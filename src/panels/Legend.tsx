import { useMemo } from 'react'
import { plainOf } from '../etapas/plain.ts'
import { MUTED } from '../etapas/ramps.ts'
import type { EtapasLayer } from '../etapas/types.ts'
import { t } from '../i18n/t.ts'
import type { Lang } from '../map/basemap.ts'
import type { LayerWithStats } from '../map/etapasLayers.ts'
import { formatValue, unitText } from '../street/words.ts'
import { type Sites, sitesOf } from '../map/sites.ts'
import { formatParameter, titleOf } from './entries.ts'
import { legendFor } from './legend.ts'
import styles from './Legend.module.css'

interface Props {
  lang: Lang
  /** The visible data layer, if any. */
  active?: LayerWithStats
  /** The layer on the right-hand side while comparing. */
  compare?: LayerWithStats
  /** Whether the places the data leads to are drawn. */
  sites: boolean
  /** Visible Context outlines. */
  overlays: LayerWithStats[]
}

/** Years, radii or assumptions of one measure share a scale, so one legend serves both sides. */
const sameScale = (a: LayerWithStats, b: LayerWithStats) =>
  a.producer === b.producer &&
  (b.variantOf === a.key ||
    (a.layer.series !== undefined && a.layer.series.id === b.layer.series?.id)) &&
  a.layer.style.breaks !== undefined &&
  JSON.stringify(a.layer.style.breaks) === JSON.stringify(b.layer.style.breaks)

/** Legend for the visible layers, bottom of the right column (docs/style.md, Panels). */
export function Legend({ lang, active, compare, sites, overlays }: Props) {
  if (!active && !overlays.length) return null
  const shared = active && compare && sameScale(active, compare)
  return (
    <section className={styles.legend} aria-label={t(lang, 'legend.title')}>
      {active && (
        <Block
          lang={lang}
          loaded={active}
          sites={sites ? sitesOf(active) : undefined}
          side={compare && !shared ? t(lang, 'compare.left') : undefined}
          also={shared ? compare : undefined}
        />
      )}
      {compare && !shared && (
        <Block
          lang={lang}
          loaded={compare}
          sites={sites ? sitesOf(compare) : undefined}
          side={t(lang, 'compare.right')}
        />
      )}
      {overlays.length > 0 && (
        <ul className={`${styles.items} ${active ? styles.separated : ''}`}>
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

function Block({
  lang,
  loaded,
  side,
  also,
  sites,
}: {
  lang: Lang
  loaded: LayerWithStats
  side?: string
  /** Another member of the same series that this legend also describes. */
  also?: LayerWithStats
  /** Places drawn over the data. */
  sites?: Sites
}) {
  const legend = useMemo(() => legendFor(loaded.layer, loaded.stats), [loaded])
  if (!legend) return null
  const plain = plainOf(loaded)
  const { unit } = loaded.layer
  const parameters = [legend.parameter, also?.layer.parameter].flatMap((p) =>
    p ? [formatParameter(p.value, p.unit)] : [],
  )
  // Values mean something to a reader only when the producer says the value is the headline.
  const values = plain?.headline === 'value' && legend.kind === 'sequential'
  const { threshold } = loaded
  // Where the colours turn, as a share of the bar: its classes have equal widths.
  const turn =
    threshold && legend.kind === 'sequential'
      ? legend.classes.filter((c) => c.from < threshold.middle).length / legend.classes.length
      : null
  return (
    <div className={styles.block}>
      <h2 className={styles.title}>
        {side && <span className={styles.side}>{side}: </span>}
        {titleOf(loaded)[lang]}
        {parameters.length > 0 && (
          <code className={styles.parameter}>{parameters.join(' | ')}</code>
        )}
      </h2>

      {legend.kind === 'sequential' && (
        <>
          <div className={styles.bar} aria-hidden="true">
            {legend.classes.map((c, i) => (
              <span key={i} style={{ background: c.colour }} />
            ))}
          </div>
          {threshold && turn !== null && (
            <div className={styles.turn}>
              <span style={{ left: `${turn * 100}%` }}>
                {formatValue(lang, threshold.middle, unit)}
                {unitText(lang, unit)}
              </span>
            </div>
          )}
          {legend.rating ? (
            <div className={styles.steps}>
              {legend.classes.map((c) => (
                <span key={c.from}>{c.from}</span>
              ))}
            </div>
          ) : (
            <div className={styles.ends}>
              <span>
                {!values
                  ? t(lang, 'legend.low')
                  : legend.classes[0].to === undefined
                    ? formatValue(lang, legend.classes[0].from, unit)
                    : `< ${formatValue(lang, legend.classes[0].to, unit)}`}
              </span>
              <span>
                {values
                  ? `≥ ${formatValue(lang, legend.classes.at(-1)!.from, unit)}${unitText(lang, unit)}`
                  : t(lang, 'legend.high')}
              </span>
            </div>
          )}
          {threshold && (
            <p className={styles.why}>
              {threshold.why[lang]}{' '}
              {threshold.source && (
                <a href={threshold.source} target="_blank" rel="noreferrer">
                  {t(lang, 'legend.source')} ↗
                </a>
              )}
            </p>
          )}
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
              {item.label ? <span>{item.label[lang]}</span> : <code>{item.value}</code>}
            </li>
          ))}
        </ul>
      )}

      {also?.variantOf && loaded.layer.versus && (
        <p className={styles.sides}>
          <span className={styles.side}>{t(lang, 'compare.left')}:</span>{' '}
          {loaded.layer.versus.own[lang]}
          <br />
          <span className={styles.side}>{t(lang, 'compare.right')}:</span> {also.layer.title[lang]}
        </p>
      )}

      <ul className={styles.items}>
        {sites && (
          <li>
            <span className={styles.site} data-shape={sites.shape} aria-hidden="true" />
            <span>
              {sites.title[lang]}
              {sites.note && <span className={styles.side}>. {sites.note[lang]}</span>}
            </span>
          </li>
        )}
        {legend.marks.map((label) => (
          <li key={label.en}>
            <span className={styles.mark} aria-hidden="true" />
            <span>{label[lang]}</span>
          </li>
        ))}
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
