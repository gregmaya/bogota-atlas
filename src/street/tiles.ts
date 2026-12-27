// Read features straight from a PMTiles file, whether or not its layer is on the
// map. The street card needs every street layer; the map only loads the visible one.
import { VectorTile } from '@mapbox/vector-tile'
import { PbfReader } from 'pbf'
import { PMTiles } from 'pmtiles'
import { type LngLat, pixelInTile, tileAt } from './geo.ts'

export interface TileFeature {
  properties: Record<string, unknown>
  geometry: GeoJSON.Geometry
}

// One reader per file, so its header and directories are fetched once.
const archives = new Map<string, PMTiles>()

function archive(url: string): PMTiles {
  const existing = archives.get(url)
  if (existing) return existing
  const created = new PMTiles(url)
  archives.set(url, created)
  return created
}

/** The features of one layer in the most detailed tile around a point; empty where there is no tile. */
export async function featuresAround(
  url: string,
  sourceLayer: string,
  point: LngLat,
): Promise<TileFeature[]> {
  const file = archive(url)
  const { maxZoom: z } = await file.getHeader()
  const { x, y } = tileAt(point, z)
  const tile = await file.getZxy(z, x, y)
  if (!tile) return []
  const layer = new VectorTile(new PbfReader(new Uint8Array(tile.data))).layers[sourceLayer]
  if (!layer) return []
  return Array.from({ length: layer.length }, (_, i) => {
    const { properties, geometry } = layer.feature(i).toGeoJSON(x, y, z)
    return { properties: properties ?? {}, geometry }
  })
}

/** Red and green of the pixel at a point, in the most detailed tile; null where there is no tile. */
export async function pixelAt(url: string, point: LngLat): Promise<[number, number] | null> {
  const file = archive(url)
  const { maxZoom: z } = await file.getHeader()
  const { x, y } = tileAt(point, z)
  const tile = await file.getZxy(z, x, y)
  if (!tile) return null
  const image = await createImageBitmap(new Blob([tile.data]), { colorSpaceConversion: 'none' })
  const [column, row] = pixelInTile(point, z, image.width)
  const context = new OffscreenCanvas(1, 1).getContext('2d', { willReadFrequently: true })!
  context.drawImage(image, -column, -row)
  const [red, green, , alpha] = context.getImageData(0, 0, 1, 1).data
  return alpha === 0 ? null : [red, green]
}
