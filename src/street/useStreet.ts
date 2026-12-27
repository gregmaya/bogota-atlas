import { useEffect, useState } from 'react'
import type { LayerWithStats } from '../map/etapasLayers.ts'
import type { LngLat } from './geo.ts'
import { type Street, loadStreet } from './profile.ts'

export type StreetState =
  | { status: 'idle' }
  | { status: 'loading' }
  | { status: 'none' }
  | { status: 'error' }
  | { status: 'ready'; street: Street }

/** The street at a point. `preferred` is read when the point changes, not watched. */
export function useStreet(
  point: LngLat | null,
  layers: LayerWithStats[],
  preferred: string | null,
): StreetState {
  const [result, setResult] = useState<{ point: LngLat; state: StreetState } | null>(null)

  useEffect(() => {
    if (!point || !layers.length) return
    let current = true
    loadStreet(point, layers, preferred)
      .then((street): StreetState => (street ? { status: 'ready', street } : { status: 'none' }))
      .catch((error: unknown): StreetState => {
        console.error('Could not read the street', error)
        return { status: 'error' }
      })
      .then((state) => {
        if (current) setResult({ point, state })
      })
    return () => {
      current = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- changing the layer keeps the street
  }, [point, layers])

  if (!point) return { status: 'idle' }
  return result?.point === point ? result.state : { status: 'loading' }
}
