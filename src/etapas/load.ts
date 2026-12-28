// Read the etapas.json files listed in data/etapas-index.json (written by
// scripts/fetch-data.mjs) and the field statistics stored in each PMTiles file.
import { archive } from './archive.ts'
import { withRemarks, withThreshold } from './thresholds.ts'
import type { Channel, EtapasFile, FieldStats, LoadedLayer } from './types.ts'

export interface IndexEntry {
  producer: string
  /** Path of the producer's etapas.json, relative to data/. */
  path: string
  channel: Channel
  /** Release tag (v1.1.0, dev-…), or local / fixture. Absent in indexes written before 2026-12-02. */
  tag?: string
}

/** Outside Etapas only release layers are listed (ADR-0008), or the public ones of a preview. */
export const listed = (entry: IndexEntry, etapas: boolean) =>
  etapas || entry.channel === 'release' || entry.channel === 'preview'

async function getJson<T>(url: string): Promise<T> {
  // Ask the site each time: a kept copy could name files a later release has replaced.
  const response = await fetch(url, { cache: 'no-cache' })
  if (!response.ok) throw new Error(`${url}: HTTP ${response.status}`)
  return (await response.json()) as T
}

export async function loadLayers(dataRoot: string, etapas: boolean): Promise<LoadedLayer[]> {
  const index = await getJson<IndexEntry[]>(new URL('etapas-index.json', dataRoot).href)
  const files = await Promise.all(
    index
      .filter((entry) => listed(entry, etapas))
      .map(async (entry) => {
        const url = new URL(entry.path, dataRoot).href
        return { url, channel: entry.channel, tag: entry.tag, file: await getJson<EtapasFile>(url) }
      }),
  )
  return files.flatMap(({ url, channel, tag, file }) =>
    file.layers.flatMap((layer) =>
      withVariant(
        withRemarks(
          withThreshold({
            key: `${file.producer}/${layer.id}`,
            producer: file.producer,
            channel,
            tag,
            layer,
            tilesUrl: new URL(layer.file, url).href,
          }),
        ),
      ),
    ),
  )
}

/**
 * A layer with `versus` holds the measure twice, e.g. with and without hills. The second
 * becomes a layer of its own on the same file and colours, offered only for comparison.
 */
export function withVariant(loaded: LoadedLayer): LoadedLayer[] {
  const { versus, ...layer } = loaded.layer
  if (!versus) return [loaded]
  const style = { ...layer.style, field: versus.field }
  // The likely range and the distribution describe the first field only.
  const other = { ...layer, style, range: undefined, distribution: undefined }
  return [
    loaded,
    {
      ...loaded,
      key: `${loaded.key}~${versus.field}`,
      variantOf: loaded.key,
      layer: {
        ...other,
        title: versus.label,
        series: undefined,
        parameter: undefined,
        plain: layer.plain && { ...layer.plain, title: versus.label },
      },
    },
  ]
}

interface TileStats {
  tilestats?: {
    layers?: {
      layer: string
      attributes?: { attribute: string; min?: number; max?: number; values?: (string | number)[] }[]
    }[]
  }
}

/** min, max and values of one field, from GDAL's tilestats in the PMTiles metadata. */
export function fieldStats(metadata: unknown, layerId: string, field: string): FieldStats {
  const layer = (metadata as TileStats).tilestats?.layers?.find((l) => l.layer === layerId)
  const attribute = layer?.attributes?.find((a) => a.attribute === field)
  if (!attribute) return {}
  return {
    min: attribute.min ?? undefined,
    max: attribute.max ?? undefined,
    values: attribute.values,
  }
}

export async function loadFieldStats(loaded: LoadedLayer): Promise<FieldStats> {
  const metadata = await archive(loaded.tilesUrl).getMetadata()
  return fieldStats(
    metadata,
    loaded.layer.source_layer ?? loaded.layer.id,
    loaded.layer.style.field,
  )
}
