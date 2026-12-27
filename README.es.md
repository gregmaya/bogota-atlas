# bogota-atlas

Atlas abierto y bilingüe de Bogotá D.C., calle por calle: población, vivienda, usos del suelo, terreno, verde, transporte y red vial, y hallazgos que los combinan.

[English](README.md)

**En línea:** <https://gregmaya.github.io/bogota-atlas/>

- Plan: [docs/plan.md](docs/plan.md)
- Lenguaje visual: [docs/style.md](docs/style.md)
- Decisiones: [docs/decisions/](docs/decisions/)

El atlas no tiene pipeline de datos propio. Cada productor publica PMTiles y un `etapas.json` que describe sus capas (ADR-0013 de `bogota-pop`); el atlas dibuja lo que esos archivos listan.

## Vista previa privada

```bash
npm run preview:build   # reúne las capas públicas de cada productor; necesita .env.local
```

Después, doble clic en `preview.command`. Abre el atlas solo en este computador.

## Licencia

Código: MIT ([LICENSE](LICENSE)). Los datos del mapa conservan la licencia de su fuente, que aparece en la página de inicio y en "Fuentes". Los mapas que usan los resultados de conectividad (conectividad, tipos de calle y "Calles como esta") son ODbL 1.0, porque esos resultados incluyen datos de OpenStreetMap.
