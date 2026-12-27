// Interface text from two dictionaries (ADR-0004). No i18n library.
import en from './en.json'
import es from './es.json'
import type { Lang } from '../map/basemap.ts'

export type Key = keyof typeof es

const dictionaries: Record<Lang, Record<Key, string>> = { es, en }

/** Interface text; {name} in it is replaced from `values`. */
export function t(lang: Lang, key: Key, values?: Record<string, string | number>): string {
  const text = dictionaries[lang][key]
  if (!values) return text
  return text.replace(/\{(\w+)\}/g, (whole, name: string) => String(values[name] ?? whole))
}
