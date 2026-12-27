import ways from '../content/ways.json'
import { useMemo } from 'react'
import type { LoadedLayer } from '../etapas/types.ts'
import { t } from '../i18n/t.ts'
import type { Lang } from '../map/basemap.ts'
import { titleOf } from '../panels/entries.ts'
import { type Dataset, type Insight, type Part, itemsOf, jumpOf, latest } from '../panels/parts.ts'
import { SOURCES } from '../panels/SourceLinks.tsx'
import { SuggestForm } from '../panels/Suggest.tsx'
import { LangSwitch } from '../panels/TopBar.tsx'
import { categoryColours } from '../etapas/style.ts'
import { JumpFigure } from './JumpFigure.tsx'
import styles from './Home.module.css'

const CODE = 'https://github.com/gregmaya/bogota-atlas'

interface Props {
  lang: Lang
  datasets: Dataset[]
  insights: Insight[]
  layers: LoadedLayer[]
  /** This build can look for streets like a picked one. */
  similar: boolean
  onLang: (lang: Lang) => void
  onOpen: (part: Part, key?: string) => void
  /** The original on the left, the streets on the right. */
  onCompare: (raw: string, streets: string) => void
  /** Look for streets like an example one. */
  onExample: () => void
}

/** What the atlas is for, its two parts and where the data comes from (ADR-0017). */
export function Home(props: Props) {
  const { lang, datasets, insights, layers, onLang, onOpen, onCompare, onExample } = props
  const featured = insights.find((i) => i.featured)
  const rest = insights.filter((i) => i !== featured)
  const open = (id: string) => {
    const dataset = datasets.find((d) => d.id === id)
    const jump = dataset && jumpOf(dataset)
    return jump ? () => onCompare(jump.raw, jump.streets) : undefined
  }

  return (
    <main className={styles.page}>
      <section className={styles.hero}>
        <div className={styles.language}>
          <span>
            {t('es', 'home.lang')} / <span lang="en">{t('en', 'home.lang')}</span>
          </span>
          <LangSwitch lang={lang} onLang={onLang} full />
        </div>
        <h1>{t(lang, 'home.title')}</h1>
        <p className={styles.lead}>{t(lang, 'home.lead')}</p>
        <div className={styles.go}>
          <button type="button" onClick={() => onOpen('data')}>
            {t(lang, 'home.toData')}
          </button>
          <button type="button" onClick={() => onOpen('insights')}>
            {t(lang, 'home.toInsights')}
          </button>
        </div>
      </section>

      <section className={styles.section}>
        <h2>{t(lang, 'home.jump')}</h2>
        <p className={styles.about}>{t(lang, 'home.jump.text')}</p>
        <JumpFigure lang={lang} datasets={datasets} open={open} />
        <details className={styles.ways}>
          <summary>{t(lang, 'home.ways')}</summary>
          <dl>
            {ways.map(({ from, how, several }) => (
              <div key={from.en}>
                <dt>{from[lang]}</dt>
                <dd>{how[lang]}</dd>
                <dd>
                  <span>{t(lang, 'home.ways.several')}:</span> {several[lang]}
                </dd>
              </div>
            ))}
          </dl>
        </details>
      </section>

      <section className={styles.part}>
        <div className={styles.partHead}>
          <h2>{t(lang, 'part.data')}</h2>
          <p>{t(lang, 'home.data.text')}</p>
          <button type="button" className={styles.link} onClick={() => onOpen('data')}>
            {t(lang, 'home.toData')} →
          </button>
        </div>
        <ul className={styles.datasets}>
          {datasets.map((d) => (
            <li key={d.id}>
              <button type="button" onClick={() => onOpen('data', latest(itemsOf(d)[0]).key)}>
                <span>{d.title[lang]}</span>
                <small>
                  {[
                    d.raw.length > 0 && t(lang, 'step.raw.short'),
                    d.streets.length > 0 && t(lang, 'step.streets.short'),
                  ]
                    .filter(Boolean)
                    .join(' → ')}
                </small>
              </button>
            </li>
          ))}
        </ul>
      </section>

      <section className={styles.part}>
        <div className={styles.partHead}>
          <h2>{t(lang, 'part.insights')}</h2>
          <p>{t(lang, 'home.insights.text')}</p>
          <button type="button" className={styles.link} onClick={() => onOpen('insights')}>
            {t(lang, 'home.toInsights')} →
          </button>
        </div>
        <div className={styles.insights}>
          {featured && <Featured lang={lang} insight={featured} onOpen={onOpen} />}
          {props.similar && (
            <article className={styles.similar}>
              <h3>{t(lang, 'similar.title')}</h3>
              <p>{t(lang, 'home.similar.text')}</p>
              <button type="button" className={styles.action} onClick={onExample}>
                {t(lang, 'home.similar.go')}
              </button>
            </article>
          )}
          <ul className={styles.questions}>
            {rest.map(({ entry }) => {
              const layer = latest(entry)
              return (
                <li key={entry.id}>
                  <button type="button" onClick={() => onOpen('insights', layer.key)}>
                    {titleOf(layer)[lang]}
                  </button>
                </li>
              )
            })}
          </ul>
        </div>
      </section>

      <section className={styles.section}>
        <h2>{t(lang, 'home.sources')}</h2>
        <p className={styles.about}>{t(lang, 'home.sources.text')}</p>
        <SourceTable lang={lang} layers={layers} />
      </section>

      <section className={styles.section} id="sugerir">
        <h2>{t(lang, 'suggest.title')}</h2>
        <p className={styles.about}>{t(lang, 'suggest.lead')}</p>
        <div className={styles.form}>
          <SuggestForm lang={lang} />
        </div>
      </section>

      <footer className={styles.footer}>
        <a href={CODE}>{t(lang, 'home.code')}</a>
        <span>{t(lang, 'home.basemap')}</span>
      </footer>
    </main>
  )
}

/** The insight that opens this part, with its kinds in the colours of the map. */
function Featured({
  lang,
  insight,
  onOpen,
}: {
  lang: Lang
  insight: Insight
  onOpen: Props['onOpen']
}) {
  const layer = latest(insight.entry)
  const kinds = categoryColours(layer.layer)
  return (
    <article className={styles.featured}>
      <h3>{titleOf(layer)[lang]}</h3>
      {insight.how && <p>{insight.how[lang]}</p>}
      <ul>
        {kinds.map(({ label, colour }) => (
          <li key={label.en}>
            <i style={{ background: colour }} />
            {label[lang]}
          </li>
        ))}
      </ul>
      <button type="button" className={styles.action} onClick={() => onOpen('insights', layer.key)}>
        {t(lang, 'home.types.go')}
      </button>
    </article>
  )
}

/** Every official source behind the layers of this build, each once. */
function SourceTable({ lang, layers }: { lang: Lang; layers: LoadedLayer[] }) {
  const rows = useMemo(() => {
    const ids = new Set(layers.flatMap((l) => l.layer.sources))
    const listed = [...ids].flatMap((id) => (SOURCES[id] ? [{ id, ...SOURCES[id] }] : []))
    // Two producers can name one official page differently.
    return listed
      .filter((s, i) => listed.findIndex((o) => o.url === s.url && o.name.es === s.name.es) === i)
      .sort(
        (a, b) =>
          a.publisher.localeCompare(b.publisher) || a.name[lang].localeCompare(b.name[lang]),
      )
  }, [layers, lang])
  return (
    <table className={styles.sources}>
      <thead>
        <tr>
          <th scope="col">{t(lang, 'home.sources.by')}</th>
          <th scope="col">{t(lang, 'home.sources.data')}</th>
          <th scope="col">{t(lang, 'home.sources.licence')}</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((s, i) => (
          <tr key={s.id} data-first={s.publisher !== rows[i - 1]?.publisher}>
            <td>{s.publisher !== rows[i - 1]?.publisher && s.publisher}</td>
            <td>
              <a href={s.url} target="_blank" rel="noreferrer">
                {s.name[lang]}
              </a>
            </td>
            <td>{s.licence ?? t(lang, 'home.sources.unstated')}</td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}
