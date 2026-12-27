import { useEffect, useMemo, useRef, useState } from 'react'
import { t } from '../i18n/t.ts'
import type { Lang } from '../map/basemap.ts'
import type { LayerWithStats } from '../map/etapasLayers.ts'
import { type SimilarMeta, type SimilarStreets, loadStreets } from '../similar/load.ts'
import { type Match, findSimilar, spreadWeights } from '../similar/match.ts'
import { inSentence, likeness } from '../similar/words.ts'
import type { LngLat } from '../street/geo.ts'
import { type StreetName, streetName } from '../street/profile.ts'
import type { PlaceState } from '../street/usePlace.ts'
import { SOURCES, SourceLinks } from './SourceLinks.tsx'
import card from './Questions.module.css'
import styles from './Similar.module.css'

export interface Found {
  id: string
  point: LngLat
}

interface Props {
  lang: Lang
  dataRoot: string
  meta: SimilarMeta
  layers: LayerWithStats[]
  /** The street to compare with. */
  state: PlaceState
  /** Index of the match the map shows, if any. */
  current: number | null
  onCurrent: (index: number | null) => void
  /** The matches, for the map. */
  onFound: (found: Found[]) => void
  /** Open a match's own card. */
  onOpen: (point: LngLat) => void
  onBack: () => void
}

const LEVELS = [0, 1, 2] as const
const TRAITS = 3
const DIFFERENCES = 2

/** "Streets like this one": takes the place of the questions while it is open. */
export function Similar(props: Props) {
  const { lang, dataRoot, meta, layers, state, current, onCurrent, onFound, onOpen, onBack } = props
  const [streets, setStreets] = useState<SimilarStreets | 'error' | null>(null)
  const [weights, setWeights] = useState(() =>
    Object.fromEntries(meta.groups.map((g) => [g.id, g.weight])),
  )
  const [names, setNames] = useState<Record<string, StreetName>>({})
  const title = useRef<HTMLHeadingElement>(null)
  const street = state.status === 'ready' ? state.place.street : null

  useEffect(() => {
    title.current?.focus({ preventScroll: true })
    loadStreets(dataRoot, meta)
      .then(setStreets)
      .catch((error: unknown) => {
        console.error('Could not read the similar streets', error)
        setStreets('error')
      })
  }, [dataRoot, meta])

  const ready = streets && streets !== 'error' ? streets : null
  const row = ready && street ? ready.rowOf(street.id) : -1
  const result = useMemo(
    () =>
      ready && row >= 0
        ? findSimilar(ready.streets, row, spreadWeights(meta.features, weights), meta.match)
        : null,
    [ready, row, meta, weights],
  )
  const found = useMemo(
    () =>
      result?.matches.map((m) => ({ id: ready!.idOf(m.row), point: ready!.lngLat(m.row) })) ?? [],
    [result, ready],
  )

  useEffect(() => {
    onFound(found)
    let wanted = true
    for (const { id, point } of found) {
      void streetName(point, id, layers).then((name) => {
        if (wanted) setNames((known) => ({ ...known, [id]: name }))
      })
    }
    return () => {
      wanted = false
    }
  }, [found, layers, onFound])

  // A match chosen on the map is brought into view in the list.
  const list = useRef<HTMLUListElement>(null)
  useEffect(() => {
    if (current !== null) list.current?.children[current]?.scrollIntoView({ block: 'nearest' })
  }, [current])

  const feature = useMemo(() => new Map(meta.features.map((f) => [f.id, f])), [meta])
  const titles = (ids: string[]) =>
    ids.map((id) => inSentence(feature.get(id)!.title[lang])).join(', ')
  // Shares of the work under other terms than plain attribution are credited in sight.
  const credits = meta.files
    .filter((f) => f.licence !== 'CC BY 4.0')
    .map((f) => {
      const sources = new Set(f.features.flatMap((id) => feature.get(id)!.sources))
      const publishers = [...sources].flatMap((id) => SOURCES[id]?.publisher ?? [])
      return `${[...new Set(publishers)].join(', ')} (${f.licence})`
    })

  return (
    <section
      id="street-card"
      className={card.card}
      data-open="true"
      aria-label={t(lang, 'similar.title')}
      aria-busy={streets === null}
      onKeyDown={(e) => e.key === 'Escape' && onBack()}
    >
      <div className={card.header}>
        <h1 ref={title} tabIndex={-1} className={card.title}>
          {t(lang, 'similar.title')}
        </h1>
        <button type="button" className={styles.back} onClick={onBack}>
          {t(lang, 'similar.back')}
        </button>
      </div>

      {street && (
        <p className={card.text}>
          {t(lang, 'similar.of')} <strong>{street.name ?? t(lang, 'street.unnamed')}</strong>
        </p>
      )}
      {!street && state.status !== 'loading' && (
        <p className={card.text}>{t(lang, 'similar.pick')}</p>
      )}
      {(streets === null || state.status === 'loading') && (
        <p className={card.text} role="status">
          {t(lang, 'similar.loading')}
        </p>
      )}
      {streets === 'error' && (
        <p className={card.text} role="status">
          {t(lang, 'similar.error')}
        </p>
      )}
      {ready && street && row < 0 && <p className={card.text}>{t(lang, 'similar.unknown')}</p>}

      {result && (
        <>
          <details className={styles.topics}>
            <summary>{t(lang, 'similar.choose')}</summary>
            {meta.groups.map((group) => (
              <fieldset key={group.id} className={styles.topic}>
                <legend>{group.title[lang]}</legend>
                {LEVELS.map((level) => (
                  <label key={level}>
                    <input
                      type="radio"
                      name={`topic-${group.id}`}
                      checked={weights[group.id] === level}
                      onChange={() => {
                        onCurrent(null)
                        setWeights({ ...weights, [group.id]: level })
                      }}
                    />
                    <span>{t(lang, `similar.level.${level}`)}</span>
                  </label>
                ))}
                {group.note && <p className={styles.caution}>{group.note[lang]}</p>}
              </fieldset>
            ))}
          </details>

          <p className={card.note}>
            {t(lang, result.matches.length ? 'similar.note' : 'similar.nothing')}
          </p>
          {result.missing.length > 0 && (
            <p className={card.note}>
              {t(lang, 'similar.missing', { list: titles(result.missing) })}
            </p>
          )}

          <ul ref={list} className={styles.list}>
            {result.matches.map((match, i) => (
              <li key={match.row} data-on={current === i}>
                <button
                  type="button"
                  className={styles.match}
                  aria-pressed={current === i}
                  onClick={() => onCurrent(i)}
                >
                  <strong>{names[found[i].id]?.name ?? t(lang, 'street.unnamed')}</strong>
                  {names[found[i].id]?.zone && (
                    <span className={styles.small}>{names[found[i].id].zone}</span>
                  )}
                  <span>{t(lang, likeness(match.distance))}</span>
                  <Reasons lang={lang} match={match} titles={titles} meta={meta} />
                </button>
                {current === i && (
                  <button
                    type="button"
                    className={styles.open}
                    onClick={() => onOpen(found[i].point)}
                  >
                    {t(lang, 'similar.open')}
                  </button>
                )}
              </li>
            ))}
          </ul>

          <p className={card.note}>{t(lang, 'similar.limits')}</p>
          <p className={card.note}>{t(lang, 'similar.ask')}</p>
          <p className={card.note}>{t(lang, 'similar.credit', { list: credits.join('; ') })}</p>
          <details className={card.details}>
            <summary>{t(lang, 'sources.title')}</summary>
            <SourceLinks
              lang={lang}
              layers={[{ sources: meta.features.flatMap((f) => f.sources), attribution: '' }]}
            />
          </details>
        </>
      )}
    </section>
  )
}

/** Why a street is in the list, and what sets it apart. */
function Reasons({
  lang,
  match,
  titles,
  meta,
}: {
  lang: Lang
  match: Match
  titles: (ids: string[]) => string
  meta: SimilarMeta
}) {
  const different = match.different.slice(0, DIFFERENCES).map(({ id, diff }) => {
    const { high, low } = meta.features.find((f) => f.id === id)!
    return (diff > 0 ? high : low)[lang]
  })
  return (
    <>
      {match.alike.length > 0 && (
        <span className={styles.small}>
          {t(lang, 'similar.alike', {
            list: titles(match.alike.slice(0, TRAITS).map((r) => r.id)),
          })}
        </span>
      )}
      <span className={styles.small}>
        {different.length
          ? t(lang, 'similar.differs', { list: different.join(', ') })
          : t(lang, 'similar.even')}
      </span>
      {match.unknown.length > 0 && (
        <span className={styles.small}>
          {t(lang, 'similar.lacks', { list: titles(match.unknown) })}
        </span>
      )}
    </>
  )
}
