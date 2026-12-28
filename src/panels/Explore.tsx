import { type ReactNode, useEffect, useRef, useState } from 'react'
import { GROUPS } from '../etapas/types.ts'
import { t } from '../i18n/t.ts'
import type { Lang } from '../map/basemap.ts'
import type { Place } from '../street/profile.ts'
import { streetViewUrl } from '../street/streetView.ts'
import type { PlaceState } from '../street/usePlace.ts'
import { type Entry, memberFor } from './entries.ts'
import { LayerItem } from './LayerItem.tsx'
import {
  type Dataset,
  type Insight,
  type Part,
  THEMES,
  hasLayer,
  itemsOf,
  jumpOf,
  latest,
} from './parts.ts'
import styles from './Explore.module.css'

interface Props {
  lang: Lang
  part: Part
  /** Loading state of the layer list. */
  status: 'loading' | 'ready' | 'error'
  /** Every layer's file has answered. */
  complete: boolean
  /** Etapas mode: work in progress is listed too. */
  etapas: boolean
  /** The layers are a private preview. */
  preview: boolean
  datasets: Dataset[]
  insights: Insight[]
  /** What is known about the picked point. */
  state: PlaceState
  /** Key of the layer on the map: its item is the open one. */
  active: string | null
  compare: string | null
  onActivate: (key: string) => void
  onCompare: (key: string | null) => void
  onClose: () => void
  onSuggest: () => void
  /** Look for streets like the picked one; absent when this build cannot. */
  onSimilar?: () => void
}

/**
 * The list beside the map, in one of two parts: Datos, each dataset as published and on the
 * streets, or Hallazgos, questions that cross several (ADR-0017). Once a place is picked,
 * every layer shows its value there.
 */
export function Explore(props: Props) {
  const { lang, part, status, state, onClose, onSimilar } = props
  const title = useRef<HTMLHeadingElement>(null)
  // Phones only: the list starts folded, so the map is visible.
  const [open, setOpen] = useState(false)
  const place = state.status === 'ready' ? state.place : null
  const picked = state.status !== 'idle'
  const street = place && !isContext(place) ? place.street : null

  // Reading starts at the title, for keyboard and screen readers. Once for each place: it is
  // read again when more layers arrive.
  const read = place && (place.street?.id ?? 'area')
  useEffect(() => {
    if (read) title.current?.focus({ preventScroll: true })
  }, [read])

  let heading = t(lang, `part.${part}`)
  if (place?.street) heading = place.street.name ?? t(lang, 'street.unnamed')
  else if (picked) heading = t(lang, 'street.place')

  const empty = !(part === 'data' ? props.datasets : props.insights).length
  return (
    <section
      id="street-card"
      className={styles.card}
      data-open={open || picked}
      aria-label={t(lang, `part.${part}`)}
      aria-busy={state.status === 'loading'}
      onKeyDown={(e) => e.key === 'Escape' && picked && onClose()}
    >
      <div className={styles.header}>
        <div className={styles.heading}>
          <h1 ref={title} tabIndex={-1} className={styles.title}>
            {heading}
          </h1>
          {picked ? (
            <button
              type="button"
              className={styles.close}
              aria-label={t(lang, 'street.close')}
              onClick={onClose}
            >
              ×
            </button>
          ) : (
            <button
              type="button"
              className={styles.toggle}
              aria-expanded={open}
              onClick={() => setOpen(!open)}
            >
              {t(lang, open ? 'explore.hide' : 'explore.show')}
            </button>
          )}
        </div>
        {street && (
          <div className={styles.actions}>
            {onSimilar && (
              <button type="button" className={styles.similar} onClick={onSimilar}>
                {t(lang, 'similar.find')}
              </button>
            )}
            <a
              className={styles.outside}
              href={streetViewUrl(street.point)}
              target="_blank"
              rel="noreferrer"
            >
              {t(lang, 'street.view')} ↗
            </a>
          </div>
        )}
      </div>

      {!picked && (
        <div className={styles.lead}>
          <p>{t(lang, `part.${part}.lead`)}</p>
        </div>
      )}
      {part === 'insights' && !picked && onSimilar && (
        <p className={styles.callout}>
          <strong>{t(lang, 'similar.title')}</strong> {t(lang, 'similar.invite')}
        </p>
      )}
      {props.etapas && <p className={styles.note}>{t(lang, 'etapas.badge')}</p>}
      {status !== 'ready' && <p className={styles.note}>{t(lang, `layers.${status}`)}</p>}
      {status === 'ready' && empty && <p className={styles.note}>{t(lang, 'layers.empty')}</p>}
      {(state.status === 'loading' || state.status === 'none' || state.status === 'error') && (
        <p className={styles.text} role="status">
          {t(lang, `street.${state.status}`)}
        </p>
      )}
      {place && isContext(place) && <p className={styles.text}>{t(lang, 'street.context')}</p>}

      {part === 'data' ? (
        <DataList
          {...props}
          place={place}
          onCompare={(key) => {
            // On a phone the list would hide the line between the two maps.
            if (key) setOpen(false)
            props.onCompare(key)
          }}
        />
      ) : (
        <InsightList {...props} place={place} />
      )}

      {place && !props.complete && (
        <p className={styles.note} role="status">
          {t(lang, 'street.more')}
        </p>
      )}
      {place && place.failed.length > 0 && (
        <p className={styles.note} role="status">
          {t(lang, 'street.partial')}
        </p>
      )}
      {place?.street && (
        <p className={styles.note}>
          {t(lang, 'street.id')} <code>{place.street.id}</code>
        </p>
      )}
      {part === 'insights' && (
        <div className={styles.callout}>
          <strong>{t(lang, 'suggest.title')}</strong> {t(lang, 'suggest.short')}
          <button type="button" className={styles.quiet} onClick={props.onSuggest}>
            {t(lang, 'suggest.open')}
          </button>
        </div>
      )}
      {!picked && <p className={styles.keys}>{t(lang, 'street.hintKeys')}</p>}
      {props.preview && !picked && <p className={styles.note}>{t(lang, 'preview.badge')}</p>}
    </section>
  )
}

const isContext = (place: Place) => place.measures.some((m) => m.readings.some((r) => r.outside))

type ListProps = Props & { place: Place | null }

function item({ lang, place, active, onActivate }: ListProps, entry: Entry, all: Entry[]) {
  // Keep the radius or year when moving between layers.
  const current = all.flatMap((e) => e.members).find((m) => m.key === active)
  const same = current?.layer.parameter && entry.parameter
  return {
    lang,
    entry,
    measure: place?.measures.find((m) => m.entry.id === entry.id),
    // Before a layer has been read, nothing is said about it here.
    placed: place !== null && entry.members.every((m) => place.read.has(m.key)),
    active,
    onOpen: () => onActivate((same ? memberFor(entry, current) : latest(entry)).key),
    onActivate,
  }
}

/**
 * Which of several folding parts is open: one at a time, or none. Until the reader folds or
 * unfolds one, it is the part that holds the layer on the map, and again when that layer changes.
 */
function useOne(active: string | null, holder: string | undefined) {
  const [chosen, setChosen] = useState<{ id: string | null; when: string | null } | null>(null)
  const open = chosen && chosen.when === active ? chosen.id : (holder ?? null)
  const toggle = (id: string) => setChosen({ id: open === id ? null : id, when: active })
  return [open, toggle] as const
}

/** A chapter of the list: closed, it says what is inside. */
function Chapter({
  title,
  holds,
  open,
  onToggle,
  children,
}: {
  title: string
  holds: string[]
  open: boolean
  onToggle: () => void
  children: ReactNode
}) {
  const box = useRef<HTMLElement>(null)
  return (
    <section ref={box} className={styles.chapter} data-open={open}>
      <h2>
        <button
          type="button"
          aria-expanded={open}
          onClick={() => {
            onToggle()
            // Closing the chapter above moves this one; bring its title back into sight.
            if (!open)
              requestAnimationFrame(() => box.current?.scrollIntoView({ block: 'nearest' }))
          }}
        >
          <span>
            {title}
            {!open && holds.length > 1 && <span className={styles.holds}>{holds.join(', ')}</span>}
          </span>
          <Arrow />
        </button>
      </h2>
      {open && <div className={styles.inside}>{children}</div>}
    </section>
  )
}

const Arrow = () => (
  <svg width="12" height="12" viewBox="0 0 12 12" fill="none" aria-hidden="true">
    <path d="M2 4l4 4 4-4" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
  </svg>
)

function DataList(props: ListProps) {
  const { lang, datasets, active, onActivate, onCompare } = props
  const holder = datasets.find((d) => itemsOf(d).some((e) => hasLayer(e, active)))
  const [chapter, toggleChapter] = useOne(active, holder?.group)
  const [dataset, toggleDataset] = useOne(active, holder?.id)
  return (
    <div className={styles.chapters}>
      {GROUPS.map((group) => {
        const inside = datasets.filter((d) => d.group === group)
        if (!inside.length) return null
        return (
          <Chapter
            key={group}
            title={t(lang, `group.${group}`)}
            holds={inside.map((d) => d.title[lang])}
            open={chapter === group}
            onToggle={() => toggleChapter(group)}
          >
            {inside.map((d) => {
              const open = dataset === d.id
              return (
                <div key={d.id} className={styles.dataset} data-open={open}>
                  <h3>
                    <button
                      type="button"
                      aria-expanded={open}
                      onClick={() => {
                        if (d === holder) return toggleDataset(d.id)
                        // One click both opens a dataset and puts it on the map.
                        onCompare(null)
                        onActivate(latest(itemsOf(d)[0]).key)
                      }}
                    >
                      {d.title[lang]}
                    </button>
                  </h3>
                  {open && <DatasetBody {...props} dataset={d} />}
                </div>
              )
            })}
          </Chapter>
        )
      })}
    </div>
  )
}

function DatasetBody(props: ListProps & { dataset: Dataset }) {
  const { lang, dataset: d, active, compare, onActivate, onCompare } = props
  const jump = jumpOf(d)
  const original = [...d.raw, ...d.between]
  const side =
    jump && active === jump.raw && compare === jump.streets
      ? 'both'
      : d.streets.some((e) => hasLayer(e, active))
        ? 'streets'
        : 'raw'
  const show = {
    raw: () => {
      onCompare(null)
      if (jump) onActivate(jump.raw)
    },
    streets: () => {
      onCompare(null)
      if (jump) onActivate(jump.streets)
    },
    both: () => {
      if (!jump) return
      onActivate(jump.raw)
      onCompare(jump.streets)
    },
  }
  const list = side === 'streets' || !original.length ? d.streets : original
  return (
    <div className={styles.body}>
      {jump && (
        <div className={styles.sides} role="group" aria-label={t(lang, 'side.label')}>
          {(['raw', 'streets', 'both'] as const).map((s) => (
            <button key={s} type="button" aria-pressed={side === s} onClick={show[s]}>
              {t(lang, `side.${s}`)}
            </button>
          ))}
        </div>
      )}
      {!d.raw.length && d.hidden && <p className={styles.why}>{d.hidden[lang]}</p>}
      {side !== 'raw' && d.jump && <p className={styles.why}>{d.jump[lang]}</p>}
      {!d.streets.length && d.only && <p className={styles.why}>{d.only[lang]}</p>}
      <div>
        {list.map((e) => (
          <LayerItem key={e.id} {...item(props, e, itemsOf(d))} />
        ))}
      </div>
    </div>
  )
}

function InsightList(props: ListProps) {
  const { lang, insights, active } = props
  const holder = insights.find((i) => hasLayer(i.entry, active))
  const [chapter, toggle] = useOne(active, holder?.featured ? undefined : holder?.theme)
  return (
    <div className={styles.chapters}>
      {insights
        .filter((i) => i.featured)
        .map((i) => (
          <div key={i.entry.id} className={styles.featured}>
            <InsightItem {...props} insight={i} />
          </div>
        ))}
      {THEMES.map(({ id, title }) => {
        const inside = insights.filter((i) => !i.featured && i.theme === id)
        if (!inside.length) return null
        return (
          <Chapter
            key={id}
            title={title[lang]}
            holds={[]}
            open={chapter === id}
            onToggle={() => toggle(id)}
          >
            {inside.map((i) => (
              <InsightItem key={i.entry.id} {...props} insight={i} />
            ))}
          </Chapter>
        )
      })}
    </div>
  )
}

function InsightItem(props: ListProps & { insight: Insight }) {
  const { lang, insights, insight, onActivate, onCompare } = props
  const { entry, uses, how } = insight
  const all = insights.map((i) => i.entry)
  return (
    <LayerItem {...item(props, entry, all)}>
      {uses.length > 0 && (
        <div className={styles.recipe}>
          <h4>{t(lang, 'insight.uses')}</h4>
          <ul>
            {uses.map((d) => (
              <li key={d.id}>
                <button
                  type="button"
                  onClick={() => {
                    onCompare(null)
                    onActivate(latest(itemsOf(d)[0]).key)
                  }}
                >
                  {d.title[lang]}
                </button>
              </li>
            ))}
          </ul>
          {how && <p>{how[lang]}</p>}
        </div>
      )}
    </LayerItem>
  )
}
