# bogota-atlas

Open, bilingual atlas of Bogotá D.C., street by street: population, housing, land use, terrain, greenery, transport and the street network, plus insights that combine them.

[Español](README.es.md)

**Live:** <https://gregmaya.github.io/bogota-atlas/>

- Plan: [docs/plan.md](docs/plan.md)
- Visual language: [docs/style.md](docs/style.md)
- Decisions: [docs/decisions/](docs/decisions/)

The atlas has no data pipeline. Each producer publishes PMTiles and an `etapas.json` that describes its layers (`bogota-pop` ADR-0013); the atlas draws whatever those files list.

## Private preview

```bash
npm run preview:build   # gathers every producer's public layers; needs .env.local
```

Then double-click `preview.command`. It opens the atlas on this computer only.

## Licence

Code: MIT ([LICENSE](LICENSE)). Data shown on the map keeps the licence of its source, listed on the homepage and under "Sources". Maps that use the connectivity results (connectivity, street types and "Streets like this one") are ODbL 1.0, because those results include OpenStreetMap data.
