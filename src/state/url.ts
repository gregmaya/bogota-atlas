// State that survives a reload lives in the URL (ADR-0001, ADR-0004, ADR-0008).
//   ?part=data|insights  the part of the map on show; no part and no layer is the homepage (ADR-0017)
//   ?lang=en        English (Spanish otherwise)
//   ?etapas=1       Etapas mode: dev, local and fixture layers are listed
//   ?layers=a,b     the active data layer and any Context overlays, keyed producer/id
//   ?compare=key    the layer on the right-hand map
//   ?opacity=60     how strongly the data is drawn, when the reader changed it
//   ?labels=0       map labels off
//   ?at=lon,lat     the point whose street card is open
// The map view lives in the hash (#zoom/lat/lon), managed by MapLibre.

export function etapasFromSearch(search: string): boolean {
  return new URLSearchParams(search).get('etapas') === '1'
}

/** Layer keys from the URL, or null when the URL doesn't say. */
export function layersFromSearch(search: string): string[] | null {
  const value = new URLSearchParams(search).get('layers')
  if (value === null) return null
  return value.split(',').filter(Boolean)
}

export const compareFromSearch = (search: string) => new URLSearchParams(search).get('compare')

export function labelsFromSearch(search: string): boolean {
  return new URLSearchParams(search).get('labels') !== '0'
}

/** The picked point from the URL, or null when absent or not a coordinate. */
export function pointFromSearch(search: string): [number, number] | null {
  const parts = (new URLSearchParams(search).get('at') ?? '').split(',')
  if (parts.length !== 2 || parts.some((p) => p.trim() === '')) return null
  const [lon, lat] = parts.map(Number)
  return Math.abs(lon) <= 180 && Math.abs(lat) <= 85 ? [lon, lat] : null
}

/** Six decimals: about 10 cm, enough to find the same street again. */
export const formatPoint = ([lon, lat]: [number, number]) => `${lon.toFixed(6)},${lat.toFixed(6)}`

/** The same search string with one parameter set (or removed when null). */
export function withParam(search: string, name: string, value: string | null): string {
  const params = new URLSearchParams(search)
  if (value === null) params.delete(name)
  else params.set(name, value)
  const text = params.toString()
  // Keep producer/id readable: URLSearchParams would encode the slash and comma.
  return text ? '?' + text.replace(/%2F/g, '/').replace(/%2C/g, ',') : ''
}

export const withLayers = (search: string, keys: string[]) =>
  withParam(search, 'layers', keys.join(','))

export function replaceParamInUrl(name: string, value: string | null) {
  const { pathname, search, hash } = window.location
  window.history.replaceState(null, '', pathname + withParam(search, name, value) + hash)
}

export type Page = 'home' | 'data' | 'insights'

/** The page an address asks for. Links from before the homepage name a layer but no part. */
export function pageFromSearch(search: string): Page | 'map' {
  const params = new URLSearchParams(search)
  const part = params.get('part')
  if (part === 'data' || part === 'insights') return part
  return ['layers', 'at', 'similar', 'compare'].some((name) => params.has(name)) ? 'map' : 'home'
}

/** Opacity from the URL as a share, or null for each layer's default. */
export function opacityFromSearch(search: string): number | null {
  const value = Number(new URLSearchParams(search).get('opacity') ?? NaN)
  return value >= 10 && value <= 95 ? value / 100 : null
}
