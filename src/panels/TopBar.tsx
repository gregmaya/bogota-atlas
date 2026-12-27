import { t } from '../i18n/t.ts'
import type { Lang } from '../map/basemap.ts'
import type { Page } from '../state/url.ts'
import type { Part } from './parts.ts'
import styles from './TopBar.module.css'

const LANGS: Lang[] = ['es', 'en']
const PARTS: Part[] = ['data', 'insights']

/** Always in sight: the way home, the two parts, suggestions and the language. */
export function TopBar({
  lang,
  page,
  onPage,
  onSuggest,
  onLang,
}: {
  lang: Lang
  page: Page
  onPage: (page: Page) => void
  onSuggest: () => void
  onLang: (lang: Lang) => void
}) {
  return (
    <header className={styles.bar}>
      <button type="button" className={styles.home} onClick={() => onPage('home')}>
        <Mark />
        <span>{t(lang, 'site.title')}</span>
      </button>
      <nav className={styles.parts} aria-label={t(lang, 'nav.parts')}>
        {PARTS.map((part) => (
          <button
            key={part}
            type="button"
            aria-current={page === part ? 'page' : undefined}
            onClick={() => onPage(part)}
          >
            {t(lang, `part.${part}`)}
          </button>
        ))}
      </nav>
      <button type="button" className={styles.suggest} onClick={onSuggest}>
        <Bubble />
        <span>{t(lang, 'suggest.open')}</span>
      </button>
      <LangSwitch lang={lang} onLang={onLang} />
    </header>
  )
}

export function LangSwitch({
  lang,
  onLang,
  full = false,
}: {
  lang: Lang
  onLang: (lang: Lang) => void
  /** Whole words, as on the homepage. */
  full?: boolean
}) {
  return (
    <div className={styles.lang} data-full={full} role="group" aria-label={t(lang, 'lang.label')}>
      {LANGS.map((code) => (
        <button
          key={code}
          type="button"
          lang={code}
          title={t(code, `lang.${code}`)}
          aria-pressed={lang === code}
          onClick={() => onLang(code)}
        >
          {full ? t(code, `lang.${code}`) : code.toUpperCase()}
        </button>
      ))}
    </div>
  )
}

const Bubble = () => (
  <svg
    width="18"
    height="18"
    viewBox="0 0 18 18"
    fill="none"
    stroke="currentColor"
    aria-hidden="true"
  >
    <path d="M2 3h14v10H8l-4 3v-3H2z" strokeWidth="1.6" strokeLinejoin="round" />
  </svg>
)

/** A few blocks with the street between them picked out. */
const Mark = () => (
  <svg width="22" height="22" viewBox="0 0 22 22" aria-hidden="true">
    <path d="M1 1h7v8H1zM1 13h7v8H1zM14 1h7v5h-7zM14 10h7v11h-7z" fill="currentColor" />
    <path d="M11 1v20" stroke="var(--accent)" strokeWidth="3" />
  </svg>
)
