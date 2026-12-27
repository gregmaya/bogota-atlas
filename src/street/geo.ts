// Small planar geometry for picking a street: metres around one point, good to
// well under 1 % at the distances used here (a few hundred metres).
export type LngLat = [number, number]

const METRES_PER_DEGREE = 111_320

/** The lines of a GeoJSON geometry; polygons and points have none here. */
export function linesOf(geometry: GeoJSON.Geometry): LngLat[][] {
  if (geometry.type === 'LineString') return [geometry.coordinates as LngLat[]]
  if (geometry.type === 'MultiLineString') return geometry.coordinates as LngLat[][]
  return []
}

export interface Nearest {
  /** Metres from the point to the line. */
  distance: number
  /** Closest point on the line. */
  point: LngLat
  /** Direction of the line there, 0 to 180 degrees. */
  bearing: number
}

/** The closest place on a set of lines, or null when there are none. */
export function nearestOnLines(point: LngLat, lines: LngLat[][]): Nearest | null {
  const kx = METRES_PER_DEGREE * Math.cos((point[1] * Math.PI) / 180)
  const ky = METRES_PER_DEGREE
  let best: Nearest | null = null
  for (const line of lines) {
    for (let i = 1; i < line.length; i++) {
      const ax = (line[i - 1][0] - point[0]) * kx
      const ay = (line[i - 1][1] - point[1]) * ky
      const dx = (line[i][0] - line[i - 1][0]) * kx
      const dy = (line[i][1] - line[i - 1][1]) * ky
      const length2 = dx * dx + dy * dy
      if (!length2) continue
      const along = Math.min(1, Math.max(0, -(ax * dx + ay * dy) / length2))
      const x = ax + along * dx
      const y = ay + along * dy
      const distance = Math.hypot(x, y)
      if (best && distance >= best.distance) continue
      best = {
        distance,
        point: [point[0] + x / kx, point[1] + y / ky],
        bearing: ((Math.atan2(dx, dy) * 180) / Math.PI + 180) % 180,
      }
    }
  }
  return best
}

/** Whether a polygon holds a point; holes count as outside. */
export function contains([x, y]: LngLat, geometry: GeoJSON.Geometry): boolean {
  const polygons =
    geometry.type === 'Polygon'
      ? [geometry.coordinates]
      : geometry.type === 'MultiPolygon'
        ? geometry.coordinates
        : []
  // Even-odd rule over all rings of one polygon, so a hole flips the answer back.
  return polygons.some((rings) => {
    let inside = false
    for (const ring of rings) {
      for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
        const [xi, yi] = ring[i]
        const [xj, yj] = ring[j]
        if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside
      }
    }
    return inside
  })
}

/** Angle between two undirected lines, 0 to 90 degrees. */
export function angleBetween(a: number, b: number): number {
  const d = Math.abs(a - b) % 180
  return d > 90 ? 180 - d : d
}

/** Tile column and row holding a point at one zoom (Web Mercator). */
export function tileAt([lon, lat]: LngLat, z: number): { x: number; y: number } {
  const n = 2 ** z
  const s = Math.sin((lat * Math.PI) / 180)
  const clamp = (v: number) => Math.min(n - 1, Math.max(0, Math.floor(v)))
  return {
    x: clamp(((lon + 180) / 360) * n),
    y: clamp((0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * n),
  }
}

/** Pixel column and row of a point inside its tile. */
export function pixelInTile(point: LngLat, z: number, size: number): [number, number] {
  // A tile of 256 pixels is the 256 x 256 tiles eight zooms below it, and so on.
  const { x, y } = tileAt(point, z + Math.log2(size))
  return [x % size, y % size]
}
