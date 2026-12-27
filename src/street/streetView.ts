/**
 * Google Street View at a point, as a plain link (Google Maps URLs): no key, nothing loaded
 * here, and Google learns nothing until the visitor follows it.
 */
export const streetViewUrl = ([lon, lat]: [number, number]) =>
  `https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=${lat.toFixed(6)},${lon.toFixed(6)}`
