import { type ReactNode, useEffect, useMemo, useRef, useState } from 'react'
import { type Key, t } from '../i18n/t.ts'
import type { Lang } from '../map/basemap.ts'
import type { LayerWithStats } from '../map/etapasLayers.ts'
import type { Focus } from '../map/MapView.tsx'
import type { Outlines } from '../map/similar.ts'
import { type SimilarMeta, type SimilarStreets, loadStreets } from '../similar/load.ts'
import { findSimilar, spreadWeights } from '../similar/match.ts'
import {
  type Stretch,
  choices,
  heading,
  metresOf,
  rowsOf,
  stretchFromParam,
  stretchParam,
  tapped,
} from '../similar/stretch.ts'
import { inSentence, meaningless, rounded } from '../similar/words.ts'
import { replaceParamInUrl } from '../state/url.ts'
import type { LngLat } from '../street/geo.ts'
import { type StreetName, streetName } from '../street/profile.ts'
import type { PlaceState } from '../street/usePlace.ts'
import { SimilarChart } from './SimilarChart.tsx'
import { SOURCES, SourceLinks } from './SourceLinks.tsx'
import topics from '../content/topics.json'
import type { Text } from '../etapas/types.ts'
import { address, mailUrl } from './contact.ts'
import card from './Explore.module.css'
import styles from './Similar.module.css'

/** What the map shows while this is open. */
export interface OnMap {
  found: { id: string; point: LngLat }[]
  /** The chosen blocks, for the window that stays on them. */
  chosen: LngLat[]
  /** The middle of the chosen street. */
  middle: LngLat
  outlines: Outlines
  focus: Focus
}

interface Props {
  lang: Lang
  dataRoot: string
  meta: SimilarMeta
  layers: LayerWithStats[]
  /** The street last picked on the map, and where. */
  state: PlaceState
  point: LngLat | null
  /** Index of the match being looked at, if any. */
  current: number | null
  onCurrent: (index: number | null) => void
  onMap: (shown: OnMap) => void
  /** Open a match's own card. */
  onOpen: (point: LngLat) => void
  onBack: () => void
  /** Tell the atlas that a match is wrong. */
  onWrong: () => void
}

/** What each topic measures, in plain words, and a clearer name where the producer's is vague. */
const TOPICS: Record<string, { title?: Text; about: Text }> = topics

const LEVELS = [0, 1, 2] as const
const STEPS = [1, 2, 3, 4, 5, 6, 7] as const

/** "Streets like this one": takes the place of the questions while it is open. */
export function Similar(props: Props) {
  const { lang, dataRoot, layers, state, point, current } = props
  const { onCurrent, onMap, onOpen, onBack, onWrong } = props
  const meta = useMemo(
    () => ({
      ...props.meta,
      groups: props.meta.groups.map((g) => ({ ...g, title: TOPICS[g.id]?.title ?? g.title })),
    }),
    [props.meta],
  )
  const [streets, setStreets] = useState<SimilarStreets | 'error' | null>(null)
  const [weights, setWeights] = useState(() =>
    Object.fromEntries(meta.groups.map((g) => [g.id, g.weight])),
  )
  const [stretch, setStretch] = useState<Stretch | null>(null)
  /** With no match open, the map shows every match or stays with the chosen street. */
  const [view, setView] = useState<'all' | 'chosen'>('all')
  const [names, setNames] = useState<Record<string, StreetName>>({})
  /** The address, shown once asked for in case no mail program opens. */
  const [mailed, setMailed] = useState(false)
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
  const chain = ready?.streets.chain
  const row = ready && street ? ready.rowOf(street.id) : -1
  const place = row < 0 ? -1 : chain ? chain.at[row]! : row

  // Each tap counts once: a language or weight change must not undo what was chosen since.
  const handled = useRef<LngLat | null>(null)
  useEffect(() => {
    if (!ready || state.status !== 'ready' || handled.current === point) return
    const first = handled.current === null
    handled.current = point
    onCurrent(null)
    const saved = new URLSearchParams(window.location.search).get('similar')
    setStretch((now) => {
      if (place < 0) return null // not in the files
      return first ? stretchFromParam(chain, saved, place) : tapped(chain, now, place)
    })
    setView(first ? 'all' : 'chosen')
  }, [ready, chain, state.status, point, place, onCurrent])

  useEffect(() => {
    if (stretch && place >= 0) replaceParamInUrl('similar', stretchParam(stretch, place))
  }, [stretch, place])

  const rows = useMemo(() => stretch && rowsOf(chain, stretch), [chain, stretch])
  const result = useMemo(
    () =>
      ready && rows
        ? findSimilar(ready.streets, rows, spreadWeights(meta.features, weights), meta.match)
        : null,
    [ready, rows, meta, weights],
  )
  const can = useMemo(
    () => (chain && stretch ? choices(chain, stretch, meta.chain!.longestM) : null),
    [chain, stretch, meta],
  )

  const shown = useMemo(() => {
    if (!ready || !rows || !result) return null
    const ids = (list: number[]) => list.map(ready.idOf)
    return {
      chosen: rows.map(ready.lngLat),
      middle: ready.lngLat(rows[rows.length >> 1]),
      found: result.matches.map((m) => ({ id: ready.idOf(m.row), point: ready.lngLat(m.row) })),
      outlines: {
        chosen: ids(rows),
        line: can && can.line.length > rows.length ? ids(can.line) : [],
        matches: ids(result.matches.flatMap((m) => m.rows)),
      },
    }
  }, [ready, rows, result, can])
  useEffect(() => {
    if (!shown || !ready || !rows || !result) return
    const match = current === null ? undefined : result.matches[current]
    const seen = match
      ? match.rows
      : view === 'chosen'
        ? rows
        : [...rows, ...result.matches.map((m) => m.row)]
    const gentle = !match && view === 'chosen'
    onMap({ ...shown, focus: { points: seen.map(ready.lngLat), gentle } })
  }, [shown, ready, rows, result, current, view, onMap])

  const anchor = ready && stretch ? (chain ? chain.rows[stretch.anchor]! : stretch.anchor) : -1
  const own = ready && anchor >= 0 ? ready.idOf(anchor) : ''
  useEffect(() => {
    if (!ready || !shown) return
    let wanted = true
    for (const { id, point: at } of [{ id: own, point: ready.lngLat(anchor) }, ...shown.found]) {
      void streetName(at, id, layers).then((name) => {
        if (wanted) setNames((known) => ({ ...known, [id]: name }))
      })
    }
    return () => {
      wanted = false
    }
  }, [ready, shown, own, anchor, layers])

  const feature = useMemo(() => new Map(meta.features.map((f) => [f.id, f])), [meta])
  const titles = (ids: string[]) =>
    ids.map((id) => inSentence(feature.get(id)!.title[lang])).join(', ')
  const size = (list: number[]) =>
    chain
      ? t(lang, list.length > 1 ? 'similar.blocks' : 'similar.block', {
          n: list.length,
          m: rounded(lang, metresOf(chain, list), 10),
        })
      : ''
  const choose = (next: Stretch) => {
    onCurrent(null)
    setView('chosen')
    setStretch(next)
  }
  // Shares of the work under other terms than plain attribution are credited in sight.
  const credits = meta.files
    .filter((f) => f.licence !== 'CC BY 4.0')
    .map((f) => {
      const sources = new Set(f.features.flatMap((id) => feature.get(id)!.sources))
      const publishers = [...sources].flatMap((id) => SOURCES[id]?.publisher ?? [])
      return `${[...new Set(publishers)].join(', ')} (${f.licence})`
    })
  const optional = meta.groups.filter((g) => g.weight === 0)
  const counted = meta.features.filter((f) => !optional.some((g) => g.id === f.group))
  const facts = {
    n: counted.length,
    topics: meta.groups.length - optional.length,
    extra: optional.map((g) => inSentence(g.title[lang])).join(', '),
    count: rounded(lang, meta.count, 1),
  }

  const tool = (label: ReactNode, next: Stretch | null) =>
    next && (
      <button type="button" className={styles.tool} onClick={() => choose(next)}>
        {label}
      </button>
    )
  const further = (next: Stretch | null, at: number, edge: number) =>
    tool(
      next &&
        t(
          lang,
          `similar.add.${heading(ready!.streets, chain!.rows[edge]!, chain!.rows[at]!)}` as Key,
        ),
      next,
    )

  return (
    <section
      id="street-card"
      className={`${card.card} ${styles.wide}`}
      data-open="true"
      aria-label={t(lang, 'similar.title')}
      aria-busy={streets === null}
      onKeyDown={(e) => e.key === 'Escape' && onBack()}
    >
      <div className={card.header}>
        <div className={card.heading}>
          <h1 ref={title} tabIndex={-1} className={card.title}>
            {t(lang, 'similar.title')}
          </h1>
          <button type="button" className={styles.back} onClick={onBack}>
            {t(lang, 'similar.back')}
          </button>
        </div>
      </div>

      {(streets === null || (state.status === 'loading' && !stretch)) && (
        <p className={card.text} role="status">
          {t(lang, 'similar.loading')}
        </p>
      )}
      {streets === 'error' && (
        <p className={card.text} role="status">
          {t(lang, 'similar.error')}
        </p>
      )}
      {!stretch && !street && state.status !== 'loading' && (
        <p className={card.text}>{t(lang, 'similar.pick')}</p>
      )}
      {ready && street && row < 0 && <p className={card.text}>{t(lang, 'similar.unknown')}</p>}

      {result && stretch && rows && (
        <>
          <div className={styles.chosen}>
            <strong className={styles.name}>
              {names[own] ? (names[own].name ?? t(lang, 'street.unnamed')) : '…'}
            </strong>
            <span className={styles.small}>
              {[names[own]?.zone, size(rows)].filter(Boolean).join(' · ')}
            </span>
            {can && (
              <div className={styles.tools}>
                {further(can.before, stretch.from - 1, stretch.from)}
                {further(can.after, stretch.to + 1, stretch.to)}
                {tool(
                  can.cut
                    ? t(lang, 'similar.wholeCut', { km: meta.chain!.longestM / 1000 })
                    : t(lang, 'similar.whole'),
                  can.whole,
                )}
                {tool(t(lang, 'similar.one'), can.one)}
              </div>
            )}
            {(can?.before || can?.after) && (
              <p className={styles.small}>{t(lang, 'similar.extend')}</p>
            )}
          </div>

          <details className={styles.topics}>
            <summary>
              {t(lang, 'similar.choose')}
              <span className={styles.small}>{t(lang, 'similar.chooseHint')}</span>
            </summary>
            {meta.groups.map((group) => (
              <fieldset key={group.id} className={styles.topic}>
                <legend>
                  {group.title[lang]}
                  <span className={styles.small}>{TOPICS[group.id]?.about[lang]}</span>
                </legend>
                {LEVELS.map((level) => (
                  <label key={level}>
                    <input
                      type="radio"
                      name={`topic-${group.id}`}
                      checked={weights[group.id] === level}
                      onChange={() => {
                        onCurrent(null)
                        setView('all')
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

          {result.matches.length > 0 ? (
            <SimilarChart
              lang={lang}
              meta={meta}
              streets={ready!.streets}
              chosen={rows}
              result={result}
              topics={meta.groups.filter((g) => weights[g.id] > 0)}
              names={shown!.found.map(({ id }) => names[id])}
              size={size}
              titles={titles}
              current={current}
              onCurrent={onCurrent}
              onAll={
                current !== null || view === 'chosen'
                  ? () => {
                      onCurrent(null)
                      setView('all')
                    }
                  : undefined
              }
              points={shown!.found.map((f) => f.point)}
              onOpen={(i) => onOpen(shown!.found[i].point)}
            />
          ) : (
            <p className={card.note}>{t(lang, 'similar.nothing')}</p>
          )}

          <div className={styles.notes}>
            {result.matches.length > 0 && (
              <p>{t(lang, 'similar.note', { n: meaningless(rows.length) })}</p>
            )}
            {result.missing.length > 0 && (
              <p>{t(lang, 'similar.missing', { list: titles(result.missing) })}</p>
            )}
            <p>{t(lang, 'similar.limits')}</p>
            <p>
              {t(lang, 'similar.wrong')}{' '}
              <button type="button" className={styles.inline} onClick={onWrong}>
                {t(lang, 'similar.tell')}
              </button>
            </p>
          </div>

          <details className={styles.how}>
            <summary>{t(lang, 'similar.how')}</summary>
            <ol>
              {STEPS.map((step) => (
                <li key={step}>{t(lang, `similar.how.${step}`, facts)}</li>
              ))}
            </ol>
          </details>
          <details className={`${styles.how} ${card.details}`}>
            <summary>{t(lang, 'sources.title')}</summary>
            <SourceLinks
              lang={lang}
              layers={[
                {
                  sources: [
                    ...meta.features.flatMap((f) => f.sources),
                    ...(meta.chain?.sources ?? []),
                  ],
                  attribution: '',
                },
              ]}
            />
          </details>
          <p className={card.note}>{t(lang, 'similar.credit', { list: credits.join('; ') })}</p>
          <p className={card.note}>
            {t(lang, 'similar.ask')}{' '}
            <button
              type="button"
              className={styles.inline}
              onClick={() => {
                window.location.href = mailUrl(t(lang, 'similar.askSubject'), '')
                setMailed(true)
              }}
            >
              {t(lang, 'similar.askMail')}
            </button>
            {mailed && <code> {address()}</code>}
          </p>
        </>
      )}
    </section>
  )
}
