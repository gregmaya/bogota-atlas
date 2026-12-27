// Keep the picked street visible: when the card would cover it, move the map just
// enough to put the street in the free part of the screen.
export interface Box {
  left: number
  top: number
  right: number
  bottom: number
}

const MARGIN = 24

/** How far to pan (screen pixels) so a point leaves the card; null when it is already clear. */
export function panToClear(
  point: { x: number; y: number },
  card: Box,
  /** The panel on the other side of the free space: above on a phone, right on a desktop. */
  panel: Box,
  screenWidth: number,
): [number, number] | null {
  const covered =
    point.x > card.left - MARGIN &&
    point.x < card.right + MARGIN &&
    point.y > card.top - MARGIN &&
    point.y < card.bottom + MARGIN
  if (!covered) return null
  const sheet = card.right - card.left > screenWidth * 0.6
  return sheet
    ? [0, point.y - (panel.bottom + card.top) / 2]
    : [point.x - (card.right + panel.left) / 2, 0]
}
