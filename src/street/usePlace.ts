import { useEffect, useState } from 'react'
import type { LayerWithStats } from '../map/etapasLayers.ts'
import type { LngLat } from './geo.ts'
import { type Place, loadPlace } from './profile.ts'

export type PlaceState =
  | { status: 'idle' }
  | { status: 'loading' }
  | { status: 'none' }
  | { status: 'error' }
  | { status: 'ready'; place: Place }

/** What is known about a point. `preferred` is read when the point changes, not watched. */
export function usePlace(
  point: LngLat | null,
  layers: LayerWithStats[],
  preferred: string | null,
): PlaceState {
  const [result, setResult] = useState<{ point: LngLat; state: PlaceState } | null>(null)

  useEffect(() => {
    if (!point || !layers.length) return
    let current = true
    loadPlace(point, layers, preferred)
      .then((place): PlaceState => (place ? { status: 'ready', place } : { status: 'none' }))
      .catch((error: unknown): PlaceState => {
        console.error('Could not read the place', error)
        return { status: 'error' }
      })
      .then((state) => {
        if (current) setResult({ point, state })
      })
    return () => {
      current = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- changing the layer keeps the place
  }, [point, layers])

  if (!point) return { status: 'idle' }
  return result?.point === point ? result.state : { status: 'loading' }
}
