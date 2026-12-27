import { useEffect, useRef, useState } from 'react'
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

  // Reading starts at the title, for keyboard and screen readers.
  useEffect(() => {
    if (place) title.current?.focus({ preventScroll: true })
  }, [place])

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
          <p className={styles.keys}>{t(lang, 'street.hintKeys')}</p>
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
    placed: Boolean(place),
    active,
    onOpen: () => onActivate((same ? memberFor(entry, current) : latest(entry)).key),
    onActivate,
  }
}

function DataList(props: ListProps) {
  const { lang, datasets, active } = props
  // Datasets the reader opened or closed; the others follow the layer on the map.
  const [chosen, setChosen] = useState<Record<string, boolean>>({})
  return GROUPS.map((group) => {
    const inGroup = datasets.filter((d) => d.group === group)
    if (!inGroup.length) return null
    return (
      <section key={group} className={styles.group}>
        <h2>{t(lang, `group.${group}`)}</h2>
        {inGroup.map((d) => {
          const shown = itemsOf(d).some((e) => hasLayer(e, active))
          const open = chosen[d.id] ?? shown
          return (
            <div key={d.id} className={styles.dataset} data-open={open}>
              <h3>
                <button
                  type="button"
                  aria-expanded={open}
                  onClick={() => setChosen({ ...chosen, [d.id]: !open })}
                >
                  <span>{d.title[lang]}</span>
                  <Steps lang={lang} dataset={d} />
                </button>
              </h3>
              {open && <DatasetBody {...props} dataset={d} />}
            </div>
          )
        })}
      </section>
    )
  })
}

/** Which of the two forms a dataset has, before opening it. */
function Steps({ lang, dataset }: { lang: Lang; dataset: Dataset }) {
  const names = [
    dataset.raw.length > 0 && t(lang, 'step.raw.short'),
    dataset.streets.length > 0 && t(lang, 'step.streets.short'),
  ].filter(Boolean)
  return <span className={styles.steps}>{names.join(' → ')}</span>
}

function DatasetBody(props: ListProps & { dataset: Dataset }) {
  const { lang, dataset: d, active, compare, onActivate, onCompare } = props
  const jump = jumpOf(d)
  const beside = jump !== null && active === jump.raw && compare === jump.streets
  const list = (entries: Entry[]) =>
    entries.map((e) => <LayerItem key={e.id} {...item(props, e, itemsOf(d))} />)
  return (
    <div className={styles.body}>
      <div className={styles.step}>
        <h4>{t(lang, 'step.raw')}</h4>
        {d.raw.length ? list(d.raw) : <p className={styles.why}>{d.hidden?.[lang]}</p>}
      </div>
      {d.between.length > 0 && (
        <div className={styles.step}>
          <h4>{t(lang, 'step.between')}</h4>
          {list(d.between)}
        </div>
      )}
      {d.streets.length > 0 ? (
        <div className={styles.step} data-street="true">
          <h4>{t(lang, 'step.streets')}</h4>
          {d.jump && <p className={styles.why}>{d.jump[lang]}</p>}
          {jump && (
            <button
              type="button"
              className={styles.beside}
              aria-pressed={beside}
              onClick={() => {
                if (beside) onCompare(null)
                else {
                  onActivate(jump.raw)
                  onCompare(jump.streets)
                }
              }}
            >
              {t(lang, beside ? 'step.single' : 'step.beside')}
            </button>
          )}
          {list(d.streets)}
        </div>
      ) : (
        d.only && <p className={styles.why}>{d.only[lang]}</p>
      )}
    </div>
  )
}

function InsightList(props: ListProps) {
  const { lang, insights, onActivate, onCompare } = props
  const all = insights.map((i) => i.entry)
  return (
    <div className={styles.insights}>
      {insights.map(({ entry, uses, how, featured }) => (
        <div key={entry.id} data-featured={featured} className={styles.insight}>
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
        </div>
      ))}
    </div>
  )
}
