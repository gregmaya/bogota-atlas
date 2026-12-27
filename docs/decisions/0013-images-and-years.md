# ADR-0013: Satellite images as values, years as a series

- **Status:** Proposed
- **Date:** 2026-12-26
- **Plan reference:** extends the contract in [docs/contract-notes.md](../contract-notes.md), item 14

## Context

Greenness, heat, built-up area and similar measures come as images (rasters), often one per year. The contract only knew areas, lines and points.

## Decision

**Images hold values, not colours.** A layer with `geometry: "raster"` is a PMTiles file of lossless tiles whose red and green channels hold one whole number per pixel. The atlas turns it into the measure with `encoding` (`value = offset + scale × raw`; raw 0 is no data) and colours it with the same ramps and breaks as every other layer, through MapLibre's `color-relief`. Pixels are drawn as squares, without blending.

**Years are a series.** Each year is its own layer; the layers share `series` and the year is the `parameter`. The year slider, the bars in the answer and the comparison (first year against last) then work with no new code.

**Streets come first.** An image is background to look at. The number for a street is a street layer made by the producer (for example, mean greenness within 50 m), joined by `segment_id` like the rest.

## Alternatives considered

- **Ready-coloured images.** Simple, but colours are fixed by the producer, the legend can disagree with the map, and a click cannot say the value.
- **Turning pixels into polygons.** Large files, slow maps.
- **Reading cloud-optimised GeoTIFF in the browser.** One more library, and tiles have to be reprojected on the reader's device.
- **An animation through the years.** Good to watch, hard to read. The slider and the comparison answer "what changed here?" better.

## Consequences

- Checked with a made-up image for three years (`scripts/example-raster.py`): colours, the hole without data, the year slider, the comparison and the value under a click. Not checked with real satellite data.
- Maps of change (gain and loss) need a two-sided colour scale, which the contract does not have yet. To be added with the first such layer.
- MapLibre calls the pixel value "elevation". That word appears in the code only.
