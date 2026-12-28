// One reader per map file, shared by the map, the street card and the legends, so a file's
// header is asked for once. A request that fails, or that is answered with the whole file
// instead of the part asked for, is made again past the browser's own copy.
import { EtagMismatch, FetchSource, PMTiles, type RangeResponse, type Source } from 'pmtiles'

const TRIES = 3

const cancelled = (error: unknown) => error instanceof Error && error.name === 'AbortError'

export class PatientSource implements Source {
  private readonly source: Pick<FetchSource, 'getKey' | 'getBytes' | 'mustReload'>
  private readonly pause: number

  constructor(source: Pick<FetchSource, 'getKey' | 'getBytes' | 'mustReload'>, pause = 400) {
    this.source = source
    this.pause = pause
  }

  getKey() {
    return this.source.getKey()
  }

  async getBytes(
    offset: number,
    length: number,
    signal?: AbortSignal,
    etag?: string,
  ): Promise<RangeResponse> {
    for (let attempt = 1; ; attempt++) {
      try {
        return await this.source.getBytes(offset, length, signal, etag)
      } catch (error) {
        // A changed file is the reader's to handle: it starts again from the new header.
        if (error instanceof EtagMismatch || cancelled(error) || attempt === TRIES) throw error
        this.source.mustReload = true
        await new Promise((resolve) => setTimeout(resolve, this.pause * attempt))
      }
    }
  }
}

const archives = new Map<string, PMTiles>()

export function archive(url: string): PMTiles {
  const existing = archives.get(url)
  if (existing) return existing
  const created = new PMTiles(new PatientSource(new FetchSource(url)))
  archives.set(url, created)
  return created
}
