import { useState } from 'react'
import { t } from '../i18n/t.ts'
import type { Lang } from '../map/basemap.ts'
import type { LayerWithStats } from '../map/etapasLayers.ts'
import { sharedUnder } from './licences.ts'
import { SourceLinks } from './SourceLinks.tsx'
import styles from './Sources.module.css'

const OSM = 'https://www.openstreetmap.org/copyright'
const PROTOMAPS = 'https://protomaps.com'

interface Props {
  lang: Lang
  /** Layers on screen; their sources are listed once each. */
  layers: LayerWithStats[]
}

/**
 * Sources, collapsed to one line at the bottom right. The OpenStreetMap credit
 * stays visible (ODbL); the full list opens on click.
 */
export function Sources({ lang, layers }: Props) {
  const [open, setOpen] = useState(false)
  const shared = sharedUnder(layers.map((l) => l.layer))
  return (
    <div className={styles.sources}>
      {open && (
        <div id="sources-list" className={styles.list}>
          <p>
            {t(lang, 'sources.basemap')}: <a href={OSM}>© OpenStreetMap</a> ·{' '}
            <a href={PROTOMAPS}>Protomaps</a>
          </p>
          <SourceLinks lang={lang} layers={layers.map((l) => l.layer)} />
          {shared.length > 0 && <p>{t(lang, 'sources.shared', { licences: shared.join(', ') })}</p>}
          <p>{t(lang, 'sources.note')}</p>
        </div>
      )}
      <div className={styles.bar}>
        <a href={OSM}>© OpenStreetMap</a>
        <button
          type="button"
          aria-expanded={open}
          aria-controls="sources-list"
          onClick={() => setOpen((v) => !v)}
        >
          {t(lang, 'sources.title')}
          <span aria-hidden="true">{open ? ' ▾' : ' ▸'}</span>
        </button>
      </div>
    </div>
  )
}
