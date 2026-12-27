import { type ReactNode, useEffect, useRef } from 'react'
import { plainOf } from '../etapas/plain.ts'
import { isRating } from '../etapas/style.ts'
import { t } from '../i18n/t.ts'
import type { Lang } from '../map/basemap.ts'
import { fill } from '../street/position.ts'
import { type Measure, type Reading, isAreaLayer, isStreetLayer } from '../street/profile.ts'
import {
  formatValue,
  levelLabel,
  periodLabel,
  positionLabel,
  positionSentence,
  unitsOf,
  unitText,
} from '../street/words.ts'
import { type Entry, formatParameter, sectionOf, titleOf } from './entries.ts'
import { SourceLinks } from './SourceLinks.tsx'
import styles from './Explore.module.css'

/** One layer of the list: closed it is a name and a value; open it is the map on show. */
export function LayerItem({
  lang,
  entry,
  measure,
  placed,
  active,
  onOpen,
  onActivate,
  children,
}: {
  lang: Lang
  entry: Entry
  measure?: Measure
  /** A place is picked, so a question without a reading has no data there. */
  placed: boolean
  active: string | null
  onOpen: () => void
  onActivate: (key: string) => void
  /** Shown after the description, e.g. what an insight combines. */
  children?: ReactNode
}) {
  const item = useRef<HTMLElement>(null)
  // The other side of a comparison belongs to the same layer.
  const member = entry.members.find((m) => m.key === active)
  const open = Boolean(member)
  const shown = member ?? entry.members[0]
  const plain = plainOf(shown)
  const { layer } = shown
  const asks = sectionOf(entry) === 'insights'
  const name = titleOf(shown)[lang]
  const byPosition = plain?.headline === 'position'
  const reading = measure?.readings.find((r) => r.loaded.key === shown.key) ?? measure?.readings[0]
  // Points and lines as published are looked at, not read at a place.
  const answers = placed && (isStreetLayer(shown) || isAreaLayer(shown))
  const facts = [
    !asks && (layer.geometry === 'point' || (layer.geometry === 'line' && layer.level === 'area'))
      ? t(lang, 'level.area')
      : levelLabel(lang, layer.level),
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
          <span>{name}</span>
          {answers && !open && (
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
          <p className={styles.facts}>
            {facts.join(' · ')}
            {!asks && <code>{layer.style.field}</code>}
          </p>
          {answers && (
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
          {reading?.beside !== undefined && (
            <p className={styles.text}>
              {reading.loaded.beside!.label[lang]}: {formatValue(lang, reading.beside)}.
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
          <p className={styles.text}>
            {(asks ? (plain?.about ?? layer.description) : layer.description)[lang]}
          </p>
          {children}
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
