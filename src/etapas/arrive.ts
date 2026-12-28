// The files of the layers answer at their own pace, and one can take half a minute. So the
// layers on show are handed over as soon as their files answer, and the rest as they come.

export interface Arrived<T> {
  /** What has been read so far, in the order asked. */
  layers: T[]
  /** Enough to read a place from: the layers on show, and the one that decides which street is meant. */
  place: boolean
  /** Every file answered or failed. */
  complete: boolean
}

interface Options<L, T> {
  read: (layer: L) => Promise<T>
  /** Handed over the moment they are all settled. */
  first: (layer: L) => boolean
  /** Not needed to draw, but needed before a place is read. */
  anchor?: L
  /** Milliseconds between the later hand-overs, so the map is not rebuilt for each file. */
  every?: number
  onFail: (layer: L, error: unknown) => void
  onArrive: (arrived: Arrived<T>) => void
}

export function arrive<L, T>(
  layers: L[],
  { read, first, anchor, every = 3000, onFail, onArrive }: Options<L, T>,
): Promise<void> {
  const settled = new Map<L, T | null>()
  let told = 0
  let waited = false
  const done = (some: L[]) => some.every((l) => settled.has(l))
  const shown = layers.filter(first)

  const tell = () => {
    if (told === settled.size) return
    told = settled.size
    const complete = done(layers)
    onArrive({
      layers: layers.flatMap((l) => settled.get(l) ?? []),
      // Read soon after opening, it would be read again at once with more layers.
      place: complete || (waited && done(shown) && (!anchor || settled.has(anchor))),
      complete,
    })
  }
  const timer = setInterval(() => {
    waited = true
    tell()
  }, every)

  // The files on show are asked for first.
  const inOrder = [...shown, ...layers.filter((l) => !first(l))]
  return Promise.all(
    inOrder.map(async (layer) => {
      const result = await read(layer).catch((error: unknown) => {
        onFail(layer, error)
        return null
      })
      settled.set(layer, result)
      if (first(layer) && done(shown)) tell()
    }),
  ).then(() => {
    clearInterval(timer)
    tell()
  })
}
