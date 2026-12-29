# Third-party parts

Everything ships inside this repo. Nothing loads from another site.

| Part | Used for | Licence |
|---|---|---|
| [Astronomy Engine](https://github.com/cosinekitty/astronomy) 2.1.19 | Planet positions, Moon phases, eclipses | MIT (`vendor/astronomy-LICENSE.txt`) |
| [opentype.js](https://github.com/opentypejs/opentype.js) 2.0.2 | Turning letters into outlines | MIT (`vendor/opentype-LICENSE.txt`) |
| [tz-lookup](https://github.com/photostructure/tz-lookup) 6.1.25 | Time zone from latitude and longitude | CC0 (`vendor/tz-lookup-LICENSE.txt`) |
| [Gelasio](https://github.com/SorkinType/Gelasio) | Lettering. Converted to TTF, with lining figures as the default digits | SIL OFL 1.1 (`assets/GELASIO-OFL.txt`) |
| [Noto Sans Symbols](https://github.com/notofonts/symbols) | Planet, sign and aspect glyphs, stored as outlines in `src/glyphs.js` | SIL OFL 1.1 (`assets/NOTO-SANS-SYMBOLS-OFL.txt`) |
| [GeoNames](https://www.geonames.org/), through the MIT package `all-the-cities` 3.1.0 | 24,000 towns and cities, trimmed to name, country, region and position | CC BY 4.0 |

`tests/reference.json` holds plain numbers calculated with the Swiss Ephemeris, used only to check accuracy. No Swiss Ephemeris code or data files are included.
