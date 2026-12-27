import { useEffect, useRef, useState } from 'react'
import { plainOf } from '../etapas/plain.ts'
import { isRating } from '../etapas/style.ts'
import { type Group, GROUPS } from '../etapas/types.ts'
import { t } from '../i18n/t.ts'
import type { Lang } from '../map/basemap.ts'
import { fill } from '../street/position.ts'
import type { Measure, Place, Reading } from '../street/profile.ts'
import type { PlaceState } from '../street/usePlace.ts'
import {
  formatValue,
  levelLabel,
  periodLabel,
  positionLabel,
  positionSentence,
  unitsOf,
  unitText,
} from '../street/words.ts'
import { type Entry, formatParameter, isOverlay, memberFor, sectionOf } from './entries.ts'
import { SourceLinks } from './SourceLinks.tsx'
import styles from './Questions.module.css'

interface Props {
  lang: Lang
  /** Loading state of the layer list. */
  status: 'loading' | 'ready' | 'error'
  /** Etapas mode: work in progress is listed too. */
  etapas: boolean
  entries: Entry[]
  /** What is known about the picked point. */
  state: PlaceState
  /** Key of the layer on the map: its question is the open one. */
  active: string | null
  onActivate: (key: string) => void
  onClose: () => void
  /** Look for streets like the picked one; absent when this build cannot. */
  onSimilar?: () => void
}

/**
 * The way into the atlas: every layer as a question, opened one at a time. Once a
 * place is picked, each question shows its answer there (docs/style.md, Questions).
 */
export function Questions(props: Props) {
  const { lang, status, etapas, entries, state, onClose, onSimilar } = props
  const title = useRef<HTMLHeadingElement>(null)
  // Phones only: the list starts folded, so the map is visible.
  const [open, setOpen] = useState(false)
  const place = state.status === 'ready' ? state.place : null
  const picked = state.status !== 'idle'

  // Reading starts at the title, for keyboard and screen readers.
  useEffect(() => {
    if (place) title.current?.focus({ preventScroll: true })
  }, [place])

  let heading = t(lang, 'site.title')
  if (place?.street) heading = place.street.name ?? t(lang, 'street.unnamed')
  else if (picked) heading = t(lang, 'street.place')

  const questions = entries.filter((e) => !isOverlay(e))
  return (
    <section
      id="street-card"
      className={styles.card}
      data-open={open || picked}
      aria-label={t(lang, 'street.label')}
      aria-busy={state.status === 'loading'}
      onKeyDown={(e) => e.key === 'Escape' && picked && onClose()}
    >
      <div className={styles.header}>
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
            {t(lang, open ? 'questions.hide' : 'questions.show')}
          </button>
        )}
      </div>

      {!picked && (
        <div>
          <p className={styles.text}>{t(lang, 'street.hint')}</p>
          <p className={styles.keys}>{t(lang, 'street.hintKeys')}</p>
        </div>
      )}
      {place?.street && onSimilar && !isContext(place) && (
        <button type="button" className={styles.similar} onClick={onSimilar}>
          {t(lang, 'similar.find')}
        </button>
      )}
      {entries.some((e) => e.channel === 'preview') && !picked && (
        <p className={styles.note}>{t(lang, 'preview.badge')}</p>
      )}
      {etapas && <p className={styles.note}>{t(lang, 'etapas.badge')}</p>}
      {status === 'loading' && <p className={styles.note}>{t(lang, 'layers.loading')}</p>}
      {status === 'error' && <p className={styles.note}>{t(lang, 'layers.error')}</p>}
      {status === 'ready' && !questions.length && (
        <p className={styles.note}>{t(lang, 'layers.empty')}</p>
      )}
      {(state.status === 'loading' || state.status === 'none' || state.status === 'error') && (
        <p className={styles.text} role="status">
          {t(lang, `street.${state.status}`)}
        </p>
      )}
      {place && isContext(place) && <p className={styles.text}>{t(lang, 'street.context')}</p>}

      {(['data', 'insights'] as const).map((section) => (
        <Section
          key={section}
          {...props}
          section={section}
          questions={questions.filter((e) => sectionOf(e) === section)}
          place={place}
        />
      ))}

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
    </section>
  )
}

const asks = (entry: Entry, lang: Lang) => (plainOf(entry.members[0])?.title ?? entry.title)[lang]

const isContext = (place: Place) => place.measures.some((m) => m.readings.some((r) => r.outside))

function Section({
  lang,
  section,
  questions,
  place,
  active,
  onActivate,
}: Props & { section: 'data' | 'insights'; questions: Entry[]; place: Place | null }) {
  const current = questions.flatMap((e) => e.members).find((m) => m.key === active)
  // Topics the reader opened or closed; the others follow the question on the map.
  const [chosen, setChosen] = useState<Partial<Record<Group, boolean>>>({})
  if (!questions.length) return null
  return (
    <div className={styles.section}>
      <h2 className={styles.sectionTitle}>{t(lang, `section.${section}`)}</h2>
      {GROUPS.map((group) => {
        const inGroup = questions.filter((e) => e.group === group)
        if (!inGroup.length) return null
        const open =
          section === 'insights' ||
          (chosen[group] ?? inGroup.some((e) => e.members.includes(current!)))
        return (
          <div key={group}>
            {section === 'data' && (
              <button
                type="button"
                className={styles.group}
                aria-expanded={open}
                onClick={() => setChosen({ ...chosen, [group]: !open })}
              >
                <span>{t(lang, `group.${group}`)}</span>
                <span>{open ? '−' : `${inGroup.length} +`}</span>
              </button>
            )}
            {open &&
              inGroup.map((entry) => (
                <Question
                  key={entry.id}
                  lang={lang}
                  entry={entry}
                  measure={place?.measures.find((m) => m.entry.id === entry.id)}
                  placed={Boolean(place)}
                  twin={questions.some((e) => e !== entry && asks(e, lang) === asks(entry, lang))}
                  active={active}
                  // Keep the radius or year when moving between questions.
                  onOpen={() => onActivate(memberFor(entry, current).key)}
                  onActivate={onActivate}
                />
              ))}
          </div>
        )
      })}
    </div>
  )
}

function Question({
  lang,
  entry,
  measure,
  placed,
  twin,
  active,
  onOpen,
  onActivate,
}: {
  lang: Lang
  entry: Entry
  measure?: Measure
  /** A place is picked, so a question without a reading has no data there. */
  placed: boolean
  /** Another entry asks the same question, so the technical title tells them apart. */
  twin: boolean
  active: string | null
  onOpen: () => void
  onActivate: (key: string) => void
}) {
  const item = useRef<HTMLElement>(null)
  const member = entry.members.find((m) => m.key === active)
  const open = Boolean(member)
  const shown = member ?? entry.members[0]
  const plain = plainOf(shown)
  const { layer } = shown
  const name = (plain?.title ?? entry.title)[lang]
  const byPosition = plain?.headline === 'position'
  const reading = measure?.readings.find((r) => r.loaded.key === shown.key) ?? measure?.readings[0]
  const facts = [
    levelLabel(lang, layer.level),
    layer.status && t(lang, `status.${layer.status}`),
    periodLabel(layer.period),
  ].filter(Boolean)

  useEffect(() => {
    if (open) item.current?.scrollIntoView({ block: 'nearest' })
  }, [open, measure])

  return (
    <article ref={item} className={styles.question} data-open={open}>
      <h3 className={styles.name}>
        <button type="button" aria-expanded={open} onClick={onOpen}>
          <span>
            {name}
            {twin && <span className={styles.technical}>{entry.title[lang]}</span>}
          </span>
          {placed && !open && (
            <span className={styles.short}>
              {reading ? shortAnswer(lang, reading, byPosition) : '—'}
              {reading?.loaded.layer.parameter && (
                <span className={styles.which}>
                  {formatParameter(
                    reading.loaded.layer.parameter.value,
                    reading.loaded.layer.parameter.unit,
                  )}
                </span>
              )}
            </span>
          )}
        </button>
      </h3>
      {open && (
        <div className={styles.answer}>
          <p className={styles.facts}>{facts.join(' · ')}</p>
          {placed && (
            <p className={styles.headline}>
              {reading ? (
                <Headline lang={lang} reading={reading} byPosition={byPosition} />
              ) : (
                t(lang, layer.geometry === 'polygon' ? 'street.outsideArea' : 'street.noValue')
              )}
              {reading && entry.parameter && layer.parameter && (
                <span className={styles.at}>
                  {' '}
                  {entry.parameter.label[lang]}:{' '}
                  {formatParameter(layer.parameter.value, entry.parameter.unit)}.
                </span>
              )}
            </p>
          )}
          {reading?.versus !== undefined && (
            <p className={styles.text}>
              {layer.versus!.label[lang]}: {formatValue(lang, reading.versus, layer.unit)}
              {unitText(lang, layer.unit)}.
            </p>
          )}
          {reading?.notes.map((note) => (
            <p key={note.en} className={styles.remark}>
              {note[lang]}
            </p>
          ))}
          {reading?.position?.kind === 'class' && (
            <p className={styles.note}>
              {t(lang, 'street.classNote', { units: unitsOf(lang, layer.level) })}
            </p>
          )}
          {measure && measure.readings.length === 1 && reading?.position && (
            <Track reading={reading} />
          )}
          {measure && measure.readings.length > 1 && (
            <ul className={styles.bars}>
              {measure.readings.map((r) => (
                <Bar
                  key={r.loaded.key}
                  lang={lang}
                  name={name}
                  reading={r}
                  byPosition={byPosition}
                  on={r.loaded.key === active}
                  onActivate={onActivate}
                />
              ))}
            </ul>
          )}
          <p className={styles.text}>{(plain?.about ?? layer.description)[lang]}</p>
          {plain?.parameter && entry.members.length > 1 && (
            <p className={styles.note}>{plain.parameter[lang]}</p>
          )}
          {plain?.caution && <p className={styles.note}>{plain.caution[lang]}</p>}
          <Details lang={lang} entry={entry} shown={shown} reading={reading} />
        </div>
      )}
    </article>
  )
}

function Details({
  lang,
  entry,
  shown,
  reading,
}: {
  lang: Lang
  entry: Entry
  shown: Entry['members'][number]
  reading?: Reading
}) {
  const { layer, producer, tag } = shown
  return (
    <details className={styles.details}>
      <summary>{t(lang, 'street.how')}</summary>
      <dl>
        <dt>{t(lang, 'street.technical')}</dt>
        <dd>{(entry.parameter ? entry.title : layer.title)[lang]}</dd>
        <dt>{t(lang, 'street.field')}</dt>
        <dd>
          <code>{layer.style.field}</code>
        </dd>
        {reading && (
          <>
            <dt>{t(lang, 'street.value')}</dt>
            <dd>
              <code>{valueText(lang, reading)}</code>
              {typeof reading.value === 'number' && unitText(lang, layer.unit)}
            </dd>
          </>
        )}
        {tag && (
          <>
            <dt>{t(lang, 'street.version')}</dt>
            <dd>
              <code>
                {producer} {tag}
              </code>
            </dd>
          </>
        )}
      </dl>
      <p>{layer.method[lang]}</p>
      <h4>{t(lang, 'sources.title')}</h4>
      <SourceLinks lang={lang} layers={[layer]} />
    </details>
  )
}

/** The value itself; a category reads in the reader's language when the producer names it. */
function valueText(lang: Lang, { value, loaded, muted }: Reading): string {
  if (value === null && muted) return loaded.layer.style.muted!.label[lang]
  if (value === null) return t(lang, 'street.noValue')
  if (typeof value === 'number') return formatValue(lang, value, loaded.layer.unit)
  return loaded.layer.style.labels?.[String(value)]?.[lang] ?? String(value)
}

/** The answer in a few characters, for a closed question or the end of a bar. */
function shortAnswer(lang: Lang, reading: Reading, byPosition: boolean): string {
  if (reading.value === null) return '—'
  if (reading.outside) return t(lang, 'street.outside')
  if (reading.position && byPosition) return positionLabel(lang, reading.position)
  return valueText(lang, reading)
}

/** The one thing to read: the place's standing, or its value with range and unit. */
function Headline({
  lang,
  reading,
  byPosition,
}: {
  lang: Lang
  reading: Reading
  byPosition: boolean
}) {
  const { value, position, range } = reading
  const { layer, stats } = reading.loaded
  const { level, unit, range: ends } = layer
  const [low, high] = range ? [range.low, range.high].map((v) => formatValue(lang, v, unit)) : []
  if (byPosition && position) return positionSentence(lang, position, level)
  if (typeof value !== 'number') return valueText(lang, reading)
  if (isRating(layer, stats)) {
    return (
      <>
        <strong className={styles.value}>{value}</strong>{' '}
        {t(lang, 'street.rating', { low: stats.min!, high: stats.max! })}
      </>
    )
  }
  return (
    <>
      <strong className={styles.value}>{formatValue(lang, value, unit)}</strong>
      {unitText(lang, unit)}
      {/* "Between 24 and 24" says nothing. */}
      {low !== high &&
        `, ${t(lang, ends?.kind === 'possible' ? 'street.limits' : 'street.range', { low, high })}`}
      .{position && <> {positionSentence(lang, position, level)}</>}
    </>
  )
}

/** One radius or year: a bar on the map's scale that also shows the layer on the map. */
function Bar({
  lang,
  name,
  reading,
  byPosition,
  on,
  onActivate,
}: {
  lang: Lang
  name: string
  reading: Reading
  byPosition: boolean
  on: boolean
  onActivate: (key: string) => void
}) {
  const { loaded, position } = reading
  const { parameter, level } = loaded.layer
  const label = parameter && formatParameter(parameter.value, parameter.unit)
  const end = shortAnswer(lang, reading, byPosition)
  const says = position ? positionSentence(lang, position, level) : valueText(lang, reading)
  const action = label
    ? t(lang, 'street.show', { title: name, parameter: label })
    : t(lang, 'street.showOne', { title: name })
  return (
    <li>
      <button
        type="button"
        className={styles.bar}
        aria-pressed={on}
        aria-label={`${action}. ${says}`}
        title={says}
        onClick={() => onActivate(loaded.key)}
      >
        <code>{label}</code>
        <Track reading={reading} />
        <code className={styles.end}>{end}</code>
      </button>
    </li>
  )
}

/** The place's standing as a length, in the colour it has on the map. */
function Track({ reading: { position, colour } }: { reading: Reading }) {
  return (
    <span className={styles.track} aria-hidden="true">
      {position && (
        <span
          className={styles.fill}
          style={{ width: `${fill(position) * 100}%`, background: colour }}
        />
      )}
    </span>
  )
}
