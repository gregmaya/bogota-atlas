import { Fragment, useEffect, useRef } from 'react'
import { t } from '../i18n/t.ts'
import type { Lang } from '../map/basemap.ts'
import type { SimilarMeta } from '../similar/load.ts'
import type { Match, Result, Streets } from '../similar/match.ts'
import { topicLevel } from '../similar/stretch.ts'
import { inSentence, likeness, written } from '../similar/words.ts'
import type { LngLat } from '../street/geo.ts'
import { streetViewUrl } from '../street/streetView.ts'
import type { StreetName } from '../street/profile.ts'
import styles from './Similar.module.css'

interface Props {
  lang: Lang
  meta: SimilarMeta
  streets: Streets
  /** Rows of the chosen blocks. */
  chosen: number[]
  result: Result
  /** The topics that count, one column each. */
  topics: SimilarMeta['groups']
  /** By match; undefined while still being read. */
  names: (StreetName | undefined)[]
  size: (rows: number[]) => string
  titles: (ids: string[]) => string
  current: number | null
  onCurrent: (index: number | null) => void
  /** Show every match on the map, when it shows something else. */
  onAll?: () => void
  /** By match, for the link to Street View. */
  points: LngLat[]
  onOpen: (index: number) => void
}

const GAPS = [0, 1, 2, 3, 'none'] as const
const TRAITS = 3
const DIFFERENCES = 2
/** A shared trait is worth a number when at most this share of streets has it. */
const RARE = 0.25

/** Every match at once: how alike it is, topic by topic. Each opens to its own measures. */
export function SimilarChart(props: Props) {
  const { lang, meta, result, topics, names, size, current, onCurrent, onAll } = props
  const body = useRef<HTMLTableSectionElement>(null)

  // Opened from the list or from the map, the match comes to the top of the card.
  useEffect(() => {
    if (current === null) return
    body.current?.querySelector('[data-on="true"]')?.scrollIntoView({ block: 'start' })
  }, [current])

  const measures = topics.map((g) => ({
    ...g,
    ids: new Set(meta.features.filter((f) => f.group === g.id).map((f) => f.id)),
  }))
  return (
    <div className={styles.chart}>
      <div className={styles.chartHead}>
        <h2>{t(lang, 'similar.chart')}</h2>
        {onAll && (
          <button type="button" className={styles.tool} onClick={onAll}>
            {t(lang, 'similar.all')}
          </button>
        )}
      </div>
      <p className={styles.small}>{t(lang, 'similar.chartNote')}</p>
      <div className={styles.table}>
        <ul className={styles.key}>
          {GAPS.map((gap) => (
            <li key={gap}>
              <i data-gap={gap} />
              {t(lang, `similar.gap.${gap}`)}
            </li>
          ))}
        </ul>
        <table>
          <thead>
            <tr>
              <th scope="col">{t(lang, 'similar.street')}</th>
              <th scope="col" className={styles.scoreHead}>
                {t(lang, 'similar.score')}
              </th>
              {topics.map((g) => (
                <th key={g.id} scope="col" className={styles.turned}>
                  <span>{g.title[lang]}</span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody ref={body}>
            {result.matches.map((match, i) => {
              const open = current === i
              const score = Math.round(match.score)
              return (
                <Fragment key={match.row}>
                  <tr data-on={open} onClick={() => onCurrent(open ? null : i)}>
                    <th scope="row">
                      <button type="button" aria-expanded={open}>
                        {names[i] ? (names[i].name ?? t(lang, 'similar.unnamed')) : '…'}
                        <span className={styles.small}>{names[i]?.zone}</span>
                      </button>
                    </th>
                    <td className={styles.score}>
                      {score}
                      <span className={styles.scale}>
                        <i style={{ width: `${score}%` }} />
                      </span>
                    </td>
                    {measures.map((g) => {
                      const gap = topicLevel(match, g.ids) ?? 'none'
                      const said = `${g.title[lang]}: ${t(lang, `similar.gap.${gap}`)}`
                      return (
                        <td key={g.id} className={styles.cell} title={said}>
                          <i data-gap={gap} role="img" aria-label={said} />
                        </td>
                      )
                    })}
                  </tr>
                  {open && (
                    <tr className={styles.detail}>
                      <td colSpan={2 + topics.length}>
                        <p>
                          <strong>{t(lang, likeness(score))}</strong>
                          {size(match.rows) && ` · ${size(match.rows)}`}
                        </p>
                        <a
                          className={styles.outside}
                          href={streetViewUrl(props.points[i])}
                          target="_blank"
                          rel="noreferrer"
                        >
                          {t(lang, 'similar.view')} ↗
                        </a>
                        <Reasons {...props} match={match} />
                        <Measures {...props} match={match} />
                        <button
                          type="button"
                          className={styles.tool}
                          onClick={() => props.onOpen(i)}
                        >
                          {t(lang, 'similar.open')}
                        </button>
                      </td>
                    </tr>
                  )}
                </Fragment>
              )
            })}
          </tbody>
        </table>
      </div>
    </div>
  )
}

/** Why a street is in the list, and what sets it apart. */
function Reasons({ lang, match, titles, meta }: Props & { match: Match }) {
  const feature = (id: string) => meta.features.find((f) => f.id === id)!
  const traits = match.alike.slice(0, TRAITS)
  // The first share is a sentence; the ones after it are read the same way.
  const first = traits.findIndex((r) => r.common <= RARE)
  const alike = traits.map(({ id, common }, i) => {
    const name = inSentence(feature(id).title[lang])
    const n = Math.max(1, Math.round(common * 100))
    if (common > RARE) return name
    return `${name} (${t(lang, i === first ? 'similar.common' : 'similar.share', { n })})`
  })
  const different = match.different
    .slice(0, DIFFERENCES)
    .map(({ id, diff }) => (diff > 0 ? feature(id).high : feature(id).low)[lang])
  return (
    <>
      {alike.length > 0 && <p>{t(lang, 'similar.alike', { list: alike.join(', ') })}</p>}
      <p>
        {different.length
          ? t(lang, 'similar.differs', { list: different.join(', ') })
          : t(lang, 'similar.even')}
      </p>
      {match.unknown.length > 0 && (
        <p>{t(lang, 'similar.lacks', { list: titles(match.unknown) })}</p>
      )}
    </>
  )
}

/** Each measure of a match beside the chosen street, on the scale of the whole city. */
function Measures({ lang, meta, streets, chosen, result, match }: Props & { match: Match }) {
  return (
    <div className={styles.measures}>
      <p className={styles.sides}>
        <i className={styles.yours} />
        {t(lang, 'similar.yours')}
        <i className={styles.other} />
        {t(lang, 'similar.this')}
      </p>
      {meta.groups.map((group) => {
        const own = meta.features.filter((f) => f.group === group.id)
        const known = own.flatMap((f) =>
          match.all.filter((r) => r.id === f.id).map((r) => ({ f, r })),
        )
        return (
          known.length > 0 && (
            <section key={group.id}>
              <h3>{group.title[lang]}</h3>
              {known.map(({ f, r }) => {
                const mine = result.chosen[f.id]
                const other = mine + r.diff
                return (
                  <div key={f.id} className={styles.measure}>
                    <span>{f.title[lang]}</span>
                    <span className={styles.track} aria-hidden="true">
                      <i
                        className={styles.span}
                        style={{
                          left: `${Math.min(mine, other) * 100}%`,
                          width: `${Math.abs(r.diff) * 100}%`,
                        }}
                      />
                      <i className={styles.other} style={{ left: `${other * 100}%` }} />
                      <i className={styles.yours} style={{ left: `${mine * 100}%` }} />
                    </span>
                    <span className={styles.values}>
                      <span>
                        {t(lang, 'similar.yours')}: {written(lang, streets, f, chosen, mine)}
                      </span>
                      <span>
                        {t(lang, 'similar.this')}: {written(lang, streets, f, match.rows, other)}
                      </span>
                    </span>
                  </div>
                )
              })}
            </section>
          )
        )
      })}
      <p className={styles.small}>{t(lang, 'similar.axis')}</p>
    </div>
  )
}
