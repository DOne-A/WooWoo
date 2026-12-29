# WooWoo

For those ADHD Entrepreneurs with WooWoo on their side.

## Natal Moon Wheel

Make a printable birth chart with the whole year's Moon calendar around it. Get an affirmation for every day of the year, based on the same chart.

It runs in your browser. **Your birth details never leave your device.** There is no account, tracking or server.

| Poster | Birth chart only | Daily affirmation |
|---|---|---|
| ![Poster with a birth chart in the middle and a circular 2027 calendar around it](docs/poster.jpg) | ![Birth chart in midnight blue and gold](docs/chart.jpg) | ![Daily page with a year wheel, the Moon phase and an affirmation](docs/daily.jpg) |

The pictures show a made-up sample person.

## What it does

**Poster**

- Birth chart with planets, houses and aspects
- Every day of the year, with New Moons, Full Moons and eclipses under their local dates
- Up to 16 key dates picked for the chart, each with a "do" and "avoid" note you can rewrite
- Prints at **any size**: A0 to A4, US poster sizes, or any width and height in mm, cm or inches
- Birth chart on its own, for small prints and frames
- Splits a big poster over A4 or US Letter pages for a home printer
- PDF with 3 mm bleed and the trim size set for print shops, plus SVG and PNG
- Five colour sets, your own accent colour, your own title, and switches for each part
- Can hide the birth date, time and place

**Daily affirmations**

- One a day with no repeats, and a plain reason for each
- Six themes to mix: wealth, career, confidence, love, calm and creativity
- Your own lines, mixed in or on their own
- Favourites, read aloud, copy and a month view
- Calendar file with a daily reminder, and a spreadsheet

**Set up**

- 24,000 places built in, or type a latitude, longitude and time zone
- Placidus, Whole Sign or Equal houses, and your own aspect orbs
- Works without a birth time, and leaves out what it can't know
- Moon phases drawn the right way round for your hemisphere
- Save your settings to a file and open them on another device

## Put it online for free

1. Fork this repo, or copy it to your own GitHub account.
2. Open **Settings**, then **Pages**.
3. Under **Source**, choose **Deploy from a branch**.
4. Choose the `main` branch and the `/ (root)` folder, then press **Save**.
5. Wait a minute or two. The address appears at the top of the same page.

## Run it on your computer

```
python3 -m http.server 8000
```

Then open `http://localhost:8000`. Opening `index.html` by double-clicking won't work, because browsers block it from loading its own files.

## Make it your own

| To change | Edit |
|---|---|
| The affirmations and themes | `data/affirmations.json` |
| Key date meanings, do and avoid notes | `src/keydates.js` |
| Poster colours and paper sizes | The top of `src/poster.js` |
| Default settings and the sample person | `src/config.js` |
| How the app looks | `src/style.css` |

There is no build step. Change a file and reload the page. Run `npm test` before you share a change. It needs Node 20 or newer, and nothing to install.

## Privacy

- All sums happen on your device. The page's security policy blocks it from contacting any other site.
- Details are saved only if you tick **Remember my details on this device**. **Clear everything** removes them.
- A settings file or poster can hold a full birth date, time and place. Banks use birth dates for identity checks, so think before you share one.
- Files ending in `.profile.json` are ignored by git, so you don't publish yours by accident.
- If you put this online, your web host may still log visits, such as IP addresses. GitHub Pages does.

## How accurate is it?

Positions, angles and houses are tested against the Swiss Ephemeris on five charts across the world, and agree within 1.5 arcminutes. Moon dates use the time zone of the place you live now.

- A birth time that's a few minutes out can move the houses. Use an official record.
- Time zone history before 1970 is patchy in some places. Compare with another chart site for older births.
- Placidus houses don't exist near the poles, so the app switches to Whole Sign and says so.
- The poster's lettering covers Latin alphabets only.

## Please note

The meanings are traditional and for reflection only. Nothing here predicts events, promises an income, or gives financial, health or legal advice.

## Licence

[MIT](LICENSE). Fonts, place data and libraries have their own open licences, listed in [THIRD_PARTY.md](THIRD_PARTY.md).
