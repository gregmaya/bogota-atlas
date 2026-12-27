# 0019. Colours that turn at a published value, places on the map, one chapter at a time

- Status: Accepted
- Date: 2026-12-27

## Context

After using the preview, Greg asked for colours that say whether a value is good or bad, for the places themselves beside the walking times, for insights by theme, and for a list with one chapter open at a time.

Colouring good and bad is a claim. The atlas shows no invented numbers (hard rule 6), and some measures, such as estrato, have no better side.

## Decision

1. **Two-sided colours only with a published value.** `src/content/thresholds.json` names, by layer or series id, the value where the colours turn, which side is better, why, and the page that says so. A value of our own, such as a city average, is allowed only if the text says it is ours. The legend shows all four. Teal is better, orange is worse. Layers without an entry keep a one-way ramp.
2. **Classes.** A threshold must be the start of a class. When the producer's classes miss it, the file gives others, and the legend no longer calls them quantiles. Where a value stands among all streets still comes from the producer's distribution.
3. **One-way ramps pass through a second hue.** Neighbouring classes are easier to tell apart, and none reads as good or bad.
4. **Places.** `src/content/sites.json` says which original layer holds the places a measure walks to, and which of them count. Pointing at one names it. They are drawn in ink over the data and can be turned off. Registered shops are not drawn one by one, since that register is by lot.
5. **Borrowed values.** `src/content/remarks.json` turns a producer's text field into a remark, on the card and with the pale core on the map. First use: streets that take their estrato from a nearby block (`estrato_origen`).
6. **Themes and chapters.** Each insight has a `theme` in `parts.json`. Both lists open one chapter at a time, and the open one follows the layer on the map. A dataset has one switch, Original, En calles, Lado a lado, in place of two lists.

## Thresholds in use

| Measure | Turns at | Who says so |
| --- | --- | --- |
| Public school, public health, food | 15 min | Goal of Bogotá's city plan (POT) for essential services |
| Public school places | 70 per 100 children | Near the city average, 68, computed by bogota-insights; the legend says it is not a goal |
| Park | 5 min | WHO Europe: a green space of 0.5 to 1 ha within 300 m |
| TransMilenio station | 12 min | ITDP: rapid transit within 1 km |
| Frequent service | 6 min | UN, indicator 11.2.1: a bus stop within 500 m |
| Bike lane | 300 m | ITDP: protected bike lane within 300 m |
| PM2.5 | 15 µg/m³ | Colombia's yearly limit from 2030 (Resolution 2254 of 2017) |
| Slope | 5% | US Access Board: steeper paths count as ramps |

Distances became minutes at the speeds the producers use, 4.8 to 5 km/h, rounded.

## Consequences

- Left one-way for lack of a value found so far: pavement width, distance to Ciclovía, greenery, trees, residents nearby.
- Food is almost all teal, because nearly every street is within 15 minutes. That is the finding, not a fault.
- Producers may publish thresholds themselves one day; the content file then goes.
