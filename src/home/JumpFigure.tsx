import { useState } from 'react'
import { type Key, t } from '../i18n/t.ts'
import type { Lang } from '../map/basemap.ts'
import type { Dataset } from '../panels/parts.ts'
import { siteRoot } from '../map/siteRoot.ts'
import styles from './Home.module.css'

/** Pictures of the atlas's own maps in public/home, made by scripts/home-pictures.mjs. */
const EXAMPLES = ['estrato', 'verdor', 'arboles'] as const

const picture = (id: string, side: 'raw' | 'streets') =>
  new URL(`home/${id}-${side}.jpg`, siteRoot()).href

/** The same place twice: as published, and with one value per street, under a line to move. */
export function JumpFigure({
  lang,
  datasets,
  open,
}: {
  lang: Lang
  datasets: Dataset[]
  /** Opens the same comparison on the map, when the build has both layers. */
  open: (dataset: string) => (() => void) | undefined
}) {
  const [id, setId] = useState<(typeof EXAMPLES)[number]>('estrato')
  const [position, setPosition] = useState(50)
  const dataset = datasets.find((d) => d.id === id)
  const from = t(lang, `home.jump.from.${id}` as Key)
  const toMap = open(id)
  return (
    <figure className={styles.jump}>
      <div className={styles.tabs}>
        {EXAMPLES.map((e) => (
          <button key={e} type="button" aria-pressed={e === id} onClick={() => setId(e)}>
            {datasets.find((d) => d.id === e)?.title[lang] ?? e}
          </button>
        ))}
      </div>
      <div className={styles.pictures}>
        <img src={picture(id, 'raw')} alt={from} width={1200} height={600} />
        <img
          src={picture(id, 'streets')}
          alt={t(lang, 'home.jump.to')}
          width={1200}
          height={600}
          style={{ clipPath: `inset(0 0 0 ${position}%)` }}
        />
        <span className={styles.from}>{from}</span>
        <span className={styles.to}>{t(lang, 'home.jump.to')}</span>
        <span className={styles.line} style={{ left: `${position}%` }} />
        <input
          type="range"
          min={0}
          max={100}
          value={position}
          aria-label={t(lang, 'home.jump.slider')}
          onChange={(e) => setPosition(Number(e.target.value))}
        />
      </div>
      <figcaption>
        <p>{dataset?.jump?.[lang]}</p>
        {toMap && (
          <button type="button" className={styles.link} onClick={toMap}>
            {t(lang, 'home.jump.open')} →
          </button>
        )}
      </figcaption>
    </figure>
  )
}
