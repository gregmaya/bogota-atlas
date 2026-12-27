// Data colours by group (docs/style.md). Interface colours never appear here.
// Checked with the dataviz validator on the white basemap (2026-11-24):
// every class clears 2:1 contrast on white.

/**
 * One ramp a group, light to dark, each passing through a second hue so that neighbouring
 * classes are easier to tell apart. None says good or bad. Light end at least 2:1 on white;
 * neighbours stay apart for colour-blind readers too (checked 2026-12-27).
 */
export const GROUP_RAMPS: Record<string, string[]> = {
  poblacion: ['#E39AA9', '#A23B72', '#3D1450'],
  terreno: ['#CDAA6E', '#8F6A3C', '#3A2410'],
  ambiente: ['#A3C04F', '#3F9453', '#0D4040'],
  usos: ['#B9A3E3', '#6D4BB5', '#2A1459'],
  forma_urbana: ['#9DB4BF', '#557089', '#1F2A3D'],
  transporte: ['#63C3C4', '#2380A3', '#152F66'],
  analisis: ['#86B6E0', '#3F6FB8', '#1E1F5C'],
}

/**
 * Street network: Spectral, cold (low) to warm (high), 12 classes. ColorBrewer
 * Spectral with lightness capped so the pale middle stays visible on white,
 * resampled to even perceptual steps. PROPOSAL, under review (see plan, Phase 1).
 */
export const RED_VIAL_SPECTRAL = [
  '#5e4fa2',
  '#4d71b2',
  '#3b93ba',
  '#58b4ad',
  '#71c07d',
  '#99bb18',
  '#bcad2f',
  '#e79900',
  '#f7814c',
  '#e4564b',
  '#c5304b',
  '#9e0142',
]

/**
 * Categorical: dataviz reference hues without yellow (reserved for selection).
 * PROPOSAL: on a map only about 3 hues stay distinct from all others, so the
 * categorical rule is still open (see plan, Phase 1).
 */
export const CATEGORICAL = [
  '#2a78d6',
  '#eb6834',
  '#1baf7a',
  '#e87ba4',
  '#008300',
  '#6250d6',
  '#e34948',
]

/** Muted context features (style.muted): light grey, distinct from the interface --line #D2D2D2. */
export const MUTED = '#CCCCCC'

export const INK = '#454647'
export const INK_MUTED = 'rgba(69, 70, 71, 0.7)'

const toLinear = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)
const toSrgb = (c: number) => (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055)

function hexToOklab(hex: string): [number, number, number] {
  const [r, g, b] = [1, 3, 5].map((i) => toLinear(parseInt(hex.slice(i, i + 2), 16) / 255))
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b)
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b)
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b)
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ]
}

function oklabToHex([L, a, b]: [number, number, number]): string {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3
  const rgb = [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ]
  return (
    '#' +
    rgb
      .map((c) =>
        Math.round(Math.min(1, Math.max(0, toSrgb(c))) * 255)
          .toString(16)
          .padStart(2, '0'),
      )
      .join('')
  )
}

/** n colours evenly spaced in OKLab along a path of two or more colours. */
export function interpolate(path: string[], n: number): string[] {
  if (n === 1) return [path.at(-1)!]
  const stops = path.map(hexToOklab)
  return Array.from({ length: n }, (_, i) => {
    const at = (i / (n - 1)) * (stops.length - 1)
    const leg = Math.min(stops.length - 2, Math.floor(at))
    const [a, b] = [stops[leg], stops[leg + 1]]
    return oklabToHex(a.map((v, k) => v + (b[k] - v) * (at - leg)) as [number, number, number])
  })
}

/** n colours picked evenly from a fixed list (keeps both ends). */
export function sample(colours: string[], n: number): string[] {
  if (n >= colours.length) return colours.slice(0, n)
  if (n === 1) return [colours.at(-1)!]
  return Array.from(
    { length: n },
    (_, i) => colours[Math.round((i * (colours.length - 1)) / (n - 1))],
  )
}

/** Where more is worse, such as dirty air: a hue no group uses. PROPOSAL. */
export const HARM: [string, string] = ['#CFA0B4', '#6B1440']

/** Two sides of a middle value: cold below, warm above, palest beside the middle. PROPOSAL. */
export const BELOW: [string, string] = ['#1F4E8C', '#93B4D6']
export const ABOVE: [string, string] = ['#E0A48C', '#8C1D18']

/**
 * Better and worse than a published value: teal and orange, which colour-blind readers can
 * tell apart (any two across the middle: OKLab distance 8.9 or more, checked 2026-12-27).
 */
export const BETTER: [string, string] = ['#0B5F5C', '#6FBDB3']
export const WORSE: [string, string] = ['#EDA365', '#8F2D0E']

/** Classes that start below `middle` take one side, the others the other; palest beside it. */
export function twoSided(starts: number[], middle: number, good?: 'low' | 'high'): string[] {
  const flip = ([a, b]: [string, string]): [string, string] => [b, a]
  const [low, high] =
    good === 'low'
      ? [BETTER, WORSE]
      : good === 'high'
        ? [flip(WORSE), flip(BETTER)]
        : [BELOW, ABOVE]
  const below = starts.filter((s) => s < middle).length
  const above = starts.length - below
  // One class alone on a side takes the colour nearest the middle.
  const first = below === 1 ? [low[1]] : below ? interpolate(low, below) : []
  const second = above === 1 ? [high[0]] : above ? interpolate(high, above) : []
  return [...first, ...second]
}

/** Sequential classes for a group. */
export function sequentialRamp(group: string, n: number): string[] {
  return group === 'red_vial'
    ? sample(RED_VIAL_SPECTRAL, n)
    : interpolate(GROUP_RAMPS[group] ?? GROUP_RAMPS.poblacion, n)
}
