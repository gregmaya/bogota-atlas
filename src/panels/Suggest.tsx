import { useEffect, useRef, useState } from 'react'
import { t } from '../i18n/t.ts'
import type { Lang } from '../map/basemap.ts'
import { address, mailUrl } from './contact.ts'
import { ISSUES, KINDS, type Kind, compose, issueUrl, viewAddress } from './suggest.ts'
import styles from './Suggest.module.css'

/** Tell the atlas something: it continues on GitHub or in a mail, whichever suits the visitor. */
export function SuggestForm({ lang, kind: first = 'idea' }: { lang: Lang; kind?: Kind }) {
  const [kind, setKind] = useState<Kind>(first)
  const [text, setText] = useState('')
  // Shown once asked for, in case no mail program opens.
  const [mailed, setMailed] = useState(false)
  const suggestion = () => ({
    kind,
    text,
    view: viewAddress(window.location),
    words: (key: Parameters<typeof t>[1]) => t(lang, key),
  })
  const send = (by: 'github' | 'mail') => {
    if (by === 'github') window.open(issueUrl(suggestion()), '_blank', 'noopener')
    else {
      const { title, body } = compose(suggestion())
      window.location.href = mailUrl(`Atlas de Bogotá · ${title}`, body)
      setMailed(true)
    }
  }
  return (
    <form
      className={styles.form}
      onSubmit={(event) => {
        event.preventDefault()
        const { submitter } = event.nativeEvent as SubmitEvent
        send((submitter as HTMLButtonElement | null)?.value === 'mail' ? 'mail' : 'github')
      }}
    >
      <div className={styles.kinds} role="group" aria-label={t(lang, 'suggest.kind')}>
        {KINDS.map((k) => (
          <button key={k} type="button" aria-pressed={k === kind} onClick={() => setKind(k)}>
            {t(lang, `suggest.kind.${k}`)}
          </button>
        ))}
      </div>
      <label className={styles.text}>
        <span>{t(lang, `suggest.ask.${kind}`)}</span>
        <textarea rows={4} value={text} onChange={(e) => setText(e.target.value)} required />
      </label>
      <div className={styles.send}>
        <button type="submit" value="github">
          {t(lang, 'suggest.github')} ↗
        </button>
        <button type="submit" value="mail">
          {t(lang, 'suggest.mail')}
        </button>
        {mailed && (
          <p role="status">
            {t(lang, 'suggest.mailed')} <code>{address()}</code>
          </p>
        )}
        <p>
          {t(lang, 'suggest.note')}{' '}
          <a href={ISSUES} target="_blank" rel="noreferrer">
            {t(lang, 'suggest.see')}
          </a>
        </p>
      </div>
    </form>
  )
}

export function SuggestDialog({
  lang,
  kind,
  onClose,
}: {
  lang: Lang
  kind: Kind
  onClose: () => void
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => dialog.current?.showModal(), [])
  return (
    <dialog
      ref={dialog}
      className={styles.dialog}
      aria-labelledby="suggest-title"
      onClose={onClose}
      onClick={(e) => e.target === dialog.current && dialog.current.close()}
    >
      <div className={styles.inside}>
        <div className={styles.header}>
          <h2 id="suggest-title">{t(lang, 'suggest.title')}</h2>
          <button
            type="button"
            aria-label={t(lang, 'street.close')}
            onClick={() => dialog.current?.close()}
          >
            ×
          </button>
        </div>
        <p>{t(lang, 'suggest.lead')}</p>
        <SuggestForm lang={lang} kind={kind} />
      </div>
    </dialog>
  )
}
