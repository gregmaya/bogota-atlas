// Everyday words for a layer (contract-notes item 8). Producers publish them as
// `plain`; src/content/plain.json covers releases made before that key existed.
import texts from '../content/plain.json'
import type { LoadedLayer, Plain } from './types.ts'

export function plainOf({ producer, key, layer }: LoadedLayer): Plain | undefined {
  const id = layer.series ? `${producer}/${layer.series.id}` : key
  const plain = layer.plain ?? (texts as Record<string, Plain>)[id]
  return plain && (JSON.parse(JSON.stringify(plain).replace(/(\d) %/g, '$1\u00a0%')) as Plain)
}
