import { useEffect, useRef } from 'react'
import { t } from '../i18n/t.ts'
import type { Lang } from '../map/basemap.ts'
import { fill } from '../street/position.ts'
import type { Measure, Reading, Street } from '../street/profile.ts'
import type { StreetState } from '../street/useStreet.ts'
import { formatNumber, periodLabel, positionLabel, positionSentence } from '../street/words.ts'
import { formatParameter } from './entries.ts'
import styles from './StreetCard.module.css'

interface Props {
  lang: Lang
  state: StreetState
  /** Key of the layer on the map: its bar is marked and gives the headline. */
  active: string | null
  onActivate: (key: string) => void
  onClose: () => void
}

/** What a street means, from every published street layer (docs/style.md, Street card). */
export function StreetCard({ lang, state, active, onActivate, onClose }: Props) {
  const title = useRef<HTMLHeadingElement>(null)
  const street = state.status === 'ready' ? state.street : null

  // Reading starts at the title, for keyboard and screen readers.
  useEffect(() => {
    if (street) title.current?.focus({ preventScroll: true })
  }, [street])

  if (state.status === 'idle') {
    return (
      <section className={`${styles.card} ${styles.hint}`} aria-label={t(lang, 'street.label')}>
        <h1 className={styles.title}>{t(lang, 'street.hintTitle')}</h1>
        <p className={styles.text}>{t(lang, 'street.hint')}</p>
        <p className={styles.keys}>{t(lang, 'street.hintKeys')}</p>
      </section>
    )
  }

  return (
    <section
      id="street-card"
      className={styles.card}
      aria-label={t(lang, 'street.label')}
      aria-busy={state.status === 'loading'}
      onKeyDown={(e) => e.key === 'Escape' && onClose()}
    >
      <div className={styles.header}>
        <h1 ref={title} tabIndex={-1} className={styles.title}>
          {street ? (street.name ?? t(lang, 'street.unnamed')) : t(lang, 'street.label')}
        </h1>
        <button
          type="button"
          className={styles.close}
          aria-label={t(lang, 'street.close')}
          onClick={onClose}
        >
          ×
        </button>
      </div>
      {state.status !== 'ready' && (
        <p className={styles.text} role="status">
          {t(lang, `street.${state.status}`)}
        </p>
      )}
      {street && <Body lang={lang} street={street} active={active} onActivate={onActivate} />}
    </section>
  )
}

function Body({
  lang,
  street,
  active,
  onActivate,
}: Pick<Props, 'lang' | 'active' | 'onActivate'> & { street: Street }) {
  const parameter = street.measures.flatMap((m) => m.readings).find((r) => r.loaded.key === active)
    ?.loaded.layer.parameter?.value
  const context = street.measures.some((m) => m.readings.some((r) => r.muted))
  return (
    <>
      {context && <p className={styles.text}>{t(lang, 'street.context')}</p>}
      {street.measures.map((measure) => (
        <MeasureBlock
          key={measure.entry.id}
          lang={lang}
          measure={measure}
          active={active}
          parameter={parameter}
          onActivate={onActivate}
        />
      ))}
      {street.failed.length > 0 && (
        <p className={styles.note} role="status">
          {t(lang, 'street.partial')}
        </p>
      )}
      <p className={styles.note}>
        {t(lang, 'street.id')} <code>{street.id}</code>
      </p>
    </>
  )
}

function MeasureBlock({
  lang,
  measure,
  active,
  parameter,
  onActivate,
}: Pick<Props, 'lang' | 'active' | 'onActivate'> & { measure: Measure; parameter?: number }) {
  const { entry, plain, readings } = measure
  // The layer on the map, else the same radius or year as it, else the first.
  const current =
    readings.find((r) => r.loaded.key === active) ??
    readings.find((r) => r.loaded.layer.parameter?.value === parameter) ??
    readings[0]
  const { layer } = current.loaded
  const name = (plain?.title ?? entry.title)[lang]
  const byPosition = plain?.headline === 'position'
  const period = periodLabel(layer.period)
  const facts = [layer.status && t(lang, `status.${layer.status}`), period].filter(Boolean)

  return (
    <article className={styles.measure}>
      <div className={styles.heading}>
        <h2 className={styles.name}>{name}</h2>
        {facts.length > 0 && <span className={styles.status}>{facts.join(' · ')}</span>}
      </div>

      <p className={styles.headline}>
        <Headline lang={lang} reading={current} byPosition={byPosition} />
        {entry.parameter && layer.parameter && (
          <span className={styles.at}>
            {' '}
            {entry.parameter.label[lang]}:{' '}
            {formatParameter(layer.parameter.value, entry.parameter.unit)}.
          </span>
        )}
      </p>
      {current.position?.kind === 'class' && !current.muted && byPosition && (
        <p className={styles.note}>{t(lang, 'street.classNote')}</p>
      )}

      <ul className={styles.bars}>
        {readings.map((reading) => (
          <Bar
            key={reading.loaded.key}
            lang={lang}
            name={name}
            reading={reading}
            byPosition={byPosition}
            on={reading.loaded.key === active}
            onActivate={onActivate}
          />
        ))}
      </ul>

      <p className={styles.text}>{(plain?.about ?? layer.description)[lang]}</p>
      {plain?.parameter && readings.length > 1 && (
        <p className={styles.note}>{plain.parameter[lang]}</p>
      )}
      {plain?.caution && <p className={styles.note}>{plain.caution[lang]}</p>}

      <details className={styles.details}>
        <summary>{t(lang, 'street.how')}</summary>
        <dl>
          <dt>{t(lang, 'street.technical')}</dt>
          <dd>{layer.title[lang]}</dd>
          <dt>{t(lang, 'street.field')}</dt>
          <dd>
            <code>{layer.style.field}</code>
          </dd>
          <dt>{t(lang, 'street.value')}</dt>
          <dd>
            <code>
              {typeof current.value === 'number'
                ? formatNumber(lang, current.value)
                : String(current.value ?? t(lang, 'street.noValue'))}
            </code>
            {layer.unit && ` ${layer.unit[lang]}`}
          </dd>
          {current.loaded.tag && (
            <>
              <dt>{t(lang, 'street.version')}</dt>
              <dd>
                <code>
                  {current.loaded.producer} {current.loaded.tag}
                </code>
              </dd>
            </>
          )}
        </dl>
        <p>{layer.method[lang]}</p>
      </details>
    </article>
  )
}

/** The one thing to read: the street's standing, or its value with range and unit. */
function Headline({
  lang,
  reading,
  byPosition,
}: {
  lang: Lang
  reading: Reading
  byPosition: boolean
}) {
  const { value, position, range, muted } = reading
  if (value === null) return t(lang, 'street.noValue')
  if (byPosition && position) return positionSentence(lang, position)
  if (typeof value !== 'number') return String(value)
  const unit = reading.loaded.layer.unit?.[lang]
  return (
    <>
      <strong className={styles.value}>{formatNumber(lang, value)}</strong>
      {unit && ` ${unit}`}
      {range &&
        `, ${t(lang, 'street.range', {
          low: formatNumber(lang, range.low),
          high: formatNumber(lang, range.high),
        })}`}
      {position && !muted && <>. {positionSentence(lang, position)}</>}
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
  const { loaded, position, value, muted } = reading
  const parameter = loaded.layer.parameter
  const label = parameter && formatParameter(parameter.value, parameter.unit)
  let end: string
  if (value === null) end = '—'
  else if (muted) end = t(lang, 'street.outside')
  else if (position && byPosition) end = positionLabel(lang, position)
  else end = typeof value === 'number' ? formatNumber(lang, value) : String(value)
  const says = position
    ? positionSentence(lang, position)
    : value === null
      ? t(lang, 'street.noValue')
      : end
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
        <code className={styles.parameter}>{label}</code>
        <span className={styles.track}>
          {position && (
            <span
              className={styles.fill}
              style={{ width: `${fill(position) * 100}%`, background: reading.colour }}
            />
          )}
        </span>
        <code className={styles.end}>{end}</code>
      </button>
    </li>
  )
}
