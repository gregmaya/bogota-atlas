import { useState } from 'react'
import type { LoadedLayer } from '../etapas/types.ts'
import { t } from '../i18n/t.ts'
import type { Lang } from '../map/basemap.ts'
import { MAX_OPACITY } from '../map/etapasLayers.ts'
import { type Entry, defaultCompare, formatParameter, isOverlay, titleOf } from './entries.ts'
import { sitesOf } from '../map/sites.ts'
import styles from './MapPanel.module.css'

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
  /** Whether the data is drawn, and how strongly. */
  dataOn: boolean
  onData: (on: boolean) => void
  opacity: number
  onOpacity: (opacity: number) => void
  /** The places the data on show leads to, such as schools. */
  sites: boolean
  onSites: (on: boolean) => void
  /** Phones only: whether the panel is unfolded. */
  open: boolean
  onOpen: (open: boolean) => void
}

/** How the map is shown: the data's strength, radius or year, comparison, context, names, link. */
export function MapPanel(props: Props) {
  const { lang, entries, active, labels, open } = props
  const questions = entries.filter((e) => !isOverlay(e))
  const overlays = entries.filter(isOverlay)
  const current = questions.find((e) => e.members.some((m) => m.key === active))
  const sites = sitesOf(current?.members.find((m) => m.key === active))
  return (
    <section className={styles.panel} aria-labelledby="map-panel-title">
      <div className={styles.header}>
        <h2 id="map-panel-title" className={styles.hidden}>
          {t(lang, 'panel.title')}
        </h2>
        <DataControl {...props} />
        <button
          type="button"
          className={styles.toggle}
          aria-expanded={open}
          onClick={() => props.onOpen(!open)}
        >
          {t(lang, open ? 'panel.hide' : 'panel.show')}
        </button>
      </div>

      {current && <Parameter {...props} entry={current} />}
      {sites && (
        <Check
          label={t(lang, 'sites.show', { what: sites.title[lang] })}
          checked={props.sites}
          onChange={props.onSites}
        />
      )}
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

/**
 * Fade or hide the data. Always in sight, on a phone too and with any panel open, so the
 * place behind can be checked at any moment (docs/style.md, Map).
 */
function DataControl({ lang, dataOn, onData, opacity, onOpacity }: Props) {
  const percent = Math.round(opacity * 100)
  return (
    <div className={styles.data} data-on={dataOn}>
      <button
        type="button"
        aria-pressed={dataOn}
        title={t(lang, dataOn ? 'data.hide' : 'data.show')}
        onClick={() => onData(!dataOn)}
      >
        <Eye open={dataOn} />
        <span>{t(lang, 'data.label')}</span>
      </button>
      <input
        type="range"
        min={10}
        max={MAX_OPACITY * 100}
        step={5}
        value={percent}
        aria-label={t(lang, 'data.opacity')}
        aria-valuetext={`${percent} %`}
        title={t(lang, 'data.opacity')}
        onChange={(e) => {
          onOpacity(Number(e.target.value) / 100)
          onData(true)
        }}
      />
      <code>{dataOn ? `${percent}%` : '0%'}</code>
    </div>
  )
}

const Eye = ({ open }: { open: boolean }) => (
  <svg
    width="20"
    height="20"
    viewBox="0 0 20 20"
    fill="none"
    stroke="currentColor"
    aria-hidden="true"
  >
    <path
      d="M1.5 10S4.5 4.5 10 4.5 18.5 10 18.5 10 15.5 15.5 10 15.5 1.5 10 1.5 10Z"
      strokeWidth="1.6"
    />
    <circle cx="10" cy="10" r="2.6" fill="currentColor" stroke="none" />
    {!open && <path d="M3 17 17 3" strokeWidth="1.8" />}
  </svg>
)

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
              <optgroup key={entry.id} label={titleOf(entry.members[0])[lang]}>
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
  const title = titleOf(member)[lang]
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
