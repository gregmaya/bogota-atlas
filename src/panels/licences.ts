import type { EtapasLayer } from '../etapas/types.ts'
import { SOURCES } from './SourceLinks.tsx'

const SHARE_ALIKE = /ODbL|BY-SA/

/** Licences that ask for a layer made with the data to be shared under the same licence. */
export const sharedUnder = (layers: Pick<EtapasLayer, 'sources'>[]): string[] => [
  ...new Set(
    layers
      .flatMap((l) => l.sources.map((id) => SOURCES[id]?.licence ?? ''))
      .filter((licence) => SHARE_ALIKE.test(licence)),
  ),
]
