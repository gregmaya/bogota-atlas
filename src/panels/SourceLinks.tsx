import known from '../content/sources.json'
import type { EtapasLayer, Text } from '../etapas/types.ts'
import type { Lang } from '../map/basemap.ts'

interface Source {
  name: Text
  publisher: string
  licence?: string
  /** The official page where the data can be read about and downloaded. */
  url: string
}

export const SOURCES: Record<string, Source> = known

/** Where layers come from, each source once, linked to its official page. */
export function SourceLinks({
  lang,
  layers,
}: {
  lang: Lang
  layers: Pick<EtapasLayer, 'sources' | 'attribution'>[]
}) {
  const ids = [...new Set(layers.flatMap((l) => l.sources))]
  // A source the atlas has no page for yet: show the producer's own credit line instead.
  const plain = layers.filter((l) => l.sources.some((id) => !SOURCES[id])).map((l) => l.attribution)
  return (
    <ul>
      {ids.map((id) => {
        const source = SOURCES[id]
        return (
          source && (
            <li key={id}>
              <a href={source.url} target="_blank" rel="noreferrer">
                {source.name[lang]}
              </a>
              , {[source.publisher, source.licence].filter(Boolean).join(', ')}
            </li>
          )
        )
      })}
      {[...new Set(plain)].map((line) => (
        <li key={line}>{line}</li>
      ))}
    </ul>
  )
}
