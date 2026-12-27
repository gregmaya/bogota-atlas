import { useState } from 'react'
import { plainOf } from '../etapas/plain.ts'
import type { LoadedLayer } from '../etapas/types.ts'
import { t } from '../i18n/t.ts'
import type { Lang } from '../map/basemap.ts'
import { type Entry, defaultCompare, formatParameter, isOverlay } from './entries.ts'
import styles from './MapPanel.module.css'

const LANGS: Lang[] = ['es', 'en']

interface Props {
  lang: Lang
  entries: Entry[]
  /** Key of the layer on the map, if any. */
  active: string | null
  /** Key of the layer on the right-hand map while comparing. */
  compare: string | null
  overlays: Set<string>
  labels: boolean
  onActivate: (key: string) => void
  onCompare: (key: string | null) => void
  onOverlay: (key: string) => void
  onLabels: (on: boolean) => void
  onLang: (lang: Lang) => void
  /** Phones only: whether the panel is unfolded. */
  open: boolean
  onOpen: (open: boolean) => void
}

/** How the map is shown: radius or year, comparison, context, names, language, link. */
export function MapPanel(props: Props) {
  const { lang, entries, active, labels, open } = props
  const questions = entries.filter((e) => !isOverlay(e))
  const overlays = entries.filter(isOverlay)
  const current = questions.find((e) => e.members.some((m) => m.key === active))
  return (
    <section className={styles.panel} aria-labelledby="map-panel-title">
      <div className={styles.header}>
        <h2 id="map-panel-title" className={styles.title}>
          {t(lang, 'panel.title')}
        </h2>
        <button
          type="button"
          className={styles.toggle}
          aria-expanded={open}
          onClick={() => props.onOpen(!open)}
        >
          {t(lang, open ? 'panel.hide' : 'panel.show')}
        </button>
        <div className={styles.lang} role="group" aria-label={t(lang, 'lang.label')}>
          {LANGS.map((code) => (
            <button
              key={code}
              type="button"
              lang={code}
              title={t(code, `lang.${code}`)}
              aria-pressed={lang === code}
              onClick={() => props.onLang(code)}
            >
              {code.toUpperCase()}
            </button>
          ))}
        </div>
      </div>

      {current && <Parameter {...props} entry={current} />}
      {current && <Compare {...props} questions={questions} />}

      {entries.length > 0 && (
        <div className={styles.footer}>
          {overlays.map((entry) => (
            <Check
              key={entry.id}
              label={entry.title[lang]}
              checked={props.overlays.has(entry.members[0].key)}
              onChange={() => props.onOverlay(entry.members[0].key)}
            />
          ))}
          <Check label={t(lang, 'map.labels')} checked={labels} onChange={props.onLabels} />
          <Share lang={lang} />
        </div>
      )}
    </section>
  )
}

function Check({
  label,
  checked,
  onChange,
}: {
  label: string
  checked: boolean
  onChange: (on: boolean) => void
}) {
  return (
    <label className={styles.check}>
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span>{label}</span>
    </label>
  )
}

/** A stepped slider for the radius or year of the layer on the map. */
function Parameter({ lang, active, onActivate, entry }: Props & { entry: Entry }) {
  if (!entry.parameter || entry.members.length < 2) return null
  const index = entry.members.findIndex((m) => m.key === active)
  const text = (m: LoadedLayer) => formatParameter(m.layer.parameter!.value, entry.parameter!.unit)
  return (
    <label className={styles.parameter}>
      <span>{entry.parameter.label[lang]}</span>
      <input
        type="range"
        min={0}
        max={entry.members.length - 1}
        step={1}
        value={index}
        aria-valuetext={text(entry.members[index])}
        onChange={(e) => onActivate(entry.members[Number(e.target.value)].key)}
      />
      <span className={styles.stops} aria-hidden="true">
        {entry.members.map((m, i) => (
          <code key={m.key} data-on={i === index}>
            {text(m)}
          </code>
        ))}
      </span>
    </label>
  )
}

/** Put a second layer on the right-hand side of a movable divider. */
function Compare({ lang, questions, active, compare, onCompare }: Props & { questions: Entry[] }) {
  const other = defaultCompare(questions, active)
  if (!other) return null
  return (
    <div className={styles.compare}>
      <Check
        label={t(lang, 'compare.toggle')}
        checked={compare !== null}
        onChange={(on) => onCompare(on ? other : null)}
      />
      {compare !== null && (
        <label className={styles.select}>
          <span>{t(lang, 'compare.with')}</span>
          <select value={compare} onChange={(e) => onCompare(e.target.value)}>
            {questions.map((entry) => (
              <optgroup
                key={entry.id}
                label={(plainOf(entry.members[0])?.title ?? entry.title)[lang]}
              >
                {[...entry.members, ...entry.variants]
                  .filter((m) => m.key !== active)
                  .map((m) => (
                    <option key={m.key} value={m.key}>
                      {optionName(lang, entry, m)}
                    </option>
                  ))}
              </optgroup>
            ))}
          </select>
        </label>
      )}
    </div>
  )
}

/** Radius or year first, so the closed list still shows it when the title is cut. */
const optionName = (lang: Lang, entry: Entry, member: LoadedLayer) => {
  const title = (plainOf(member)?.title ?? entry.title)[lang]
  const { parameter } = member.layer
  return entry.parameter && parameter
    ? `${formatParameter(parameter.value, parameter.unit)} · ${title}`
    : title
}

/** The address already holds the map, the place and the comparison; this copies it. */
function Share({ lang }: { lang: Lang }) {
  const [result, setResult] = useState<'done' | 'failed' | null>(null)
  const copy = () =>
    navigator.clipboard
      .writeText(window.location.href)
      .then(() => setResult('done'))
      .catch(() => setResult('failed'))
      .finally(() => window.setTimeout(() => setResult(null), 4000))
  return (
    <div className={styles.share}>
      <button type="button" onClick={copy}>
        {t(lang, 'share.copy')}
      </button>
      <span role="status">{result && t(lang, `share.${result}`)}</span>
    </div>
  )
}
