// Files behind "streets like this one": data/similar/, present only when a build includes them.
import type { Text } from '../etapas/types.ts'
import type { Options } from './match.ts'
import { type Meta, readStreets } from './read.ts'

export interface SimilarFeature {
  id: string
  group: string
  title: Text
  /** Words for "this street has more" and "less". */
  high: Text
  low: Text
  /** Turns a position back into a value: `times`, then rounded to `step`. */
  show?: Text & { times: number; step: number; none?: Text }
  scale?: number[] | null
  sources: string[]
}

export interface SimilarMeta extends Meta {
  /** The street network the ids belong to. */
  network_version: string
  chain?: { file: string; licence: string; longestM: number; sources: string[] }
  files: { file: string; licence: string; features: string[] }[]
  /** `weight` is where the reader starts; `note` is shown beside the topic. */
  groups: { id: string; title: Text; weight: number; note?: Text }[]
  features: SimilarFeature[]
  match: Options
}

export type SimilarStreets = ReturnType<typeof readStreets>

/** The description, or null when this build has no such files. */
export async function loadSimilarMeta(dataRoot: string): Promise<SimilarMeta | null> {
  const response = await fetch(new URL('similar/similar.json', dataRoot), { cache: 'no-cache' })
  // Some servers answer a missing file with the page itself.
  if (!response.ok || !response.headers.get('content-type')?.includes('json')) return null
  return (await response.json()) as SimilarMeta
}

/** About 3.4 MB, so read only when somebody asks. A measure file that fails leaves its measures out. */
export async function loadStreets(dataRoot: string, meta: SimilarMeta): Promise<SimilarStreets> {
  const names = [meta.index, ...(meta.chain ? [meta.chain] : []), ...meta.files].map((f) => f.file)
  const parts = await Promise.all(
    names.map(async (name): Promise<[string, ArrayBuffer][]> => {
      try {
        const response = await fetch(new URL(`similar/${name}`, dataRoot), { cache: 'no-cache' })
        if (!response.ok) throw new Error(`HTTP ${response.status}`)
        return [[name, await response.arrayBuffer()]]
      } catch (error) {
        console.error(`Left out ${name}`, error)
        return []
      }
    }),
  )
  return readStreets(meta, Object.fromEntries(parts.flat()))
}
