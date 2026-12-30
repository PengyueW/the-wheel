# The Wheel

Six historical maps on one timeline. Drag it from the first farmers to today and watch states, empires and peoples rise, spread and vanish. A static site without dependencies, in eight languages.

| Map | Area | From |
|---|---|---|
| **Five Thousand Years of China** (华夏五千年) | China, Japan, Korea, Mongolia | 8000 BCE |
| **The Roots of the Middle East** | Greece to the Indus, Sudan to the Caspian | 9500 BCE |
| **Ancient and Modern Europe** | Iceland to the Urals, with the Mediterranean | 7000 BCE |
| **Historical India and South-East Asia** | the Indus to New Guinea | 7000 BCE |
| **Where it all started: Africa** | all of Africa, with Arabia | 7500 BCE |
| **Jungles and Mountains of Latin America** | Mexico to Cape Horn | 3500 BCE |

Together they hold about 2,400 states, peoples and cultures, 12,000 border shapes and 12,000 reigns, from more than 480 numbered sources.

## Run it

Open `index.html`. There is nothing to install or build, and no server is needed.

A link can open one map at one moment: `map.html?r=europe&lang=en&t=1360.5`, with `r` = china, mideast, europe, india, africa or latam, `lang` = zh-Hans, zh-Hant, en, de, fr, es, ru or ar, and `t` = the year (negative for BCE).

## What it does

- **Territories.** Every state alive at a moment is drawn in its own colour, with its name at the deepest point of its land. Borders change on the date they changed.
- **Stripes.** Land fought over, occupied or of disputed allegiance is striped in the colours of all sides. On the five newer maps, areas disputed today also have a dashed outline. Wording on disputed land follows the UN position.
- **Graded borders.** Every shape names its sources and a grade: A treaty, survey or official boundary; B two independent sources; C one source; D reconstructed from sites or texts, drawn dashed and faded.
- **Islands** have their own record of who held them and when, and are drawn whole from their real coastline.
- **Timeline.** Hold it for about 0.6 seconds to zoom in, down to single days: stop on 9 February 1234 and see the last Jin emperor reign for half a day. Playback has three speeds; space pauses, the arrow keys step.
- **Panels.** Rulers in office with regnal year, predecessor and successor (and temple, posthumous and era names where they exist); a list of the states on the map; a card for every state with capital, founder, end, population, summary and evidence.
- **Languages.** Simplified and Traditional Chinese, English, German, French, Spanish, Russian and Arabic, with right-to-left panels.

## How far to trust it

- Most states before about 1700 never had a surveyed border. The shapes are illustrations, not scholarship; the grade tells how sure each one is.
- The first draft of the five newer maps comes from the dataset [Cliopatria](https://github.com/Seshat-Global-History-Databank/cliopatria) v0.2.2. Corrections, missing states, rulers and texts were worked out mainly from Wikipedia articles.
- The China map was drawn by hand after Tan Qixiang's *Historical Atlas of China* and revised in December 2026 against general histories, Cliopatria and Wikipedia, without a new page-by-page comparison with the atlas. Hainan is left blank from 46 BCE to about 540, following Tan. Xia, Shang and Zhou dates follow the Xia–Shang–Zhou Chronology Project; everything before 841 BCE is inferred.
- `tools/facts/` holds more than 2,500 dated facts ("who held this city in this year", "who ruled then") that the maps are tested against.
- Known slip: the district of Iğdır is shown as Ottoman from 1795 to 1878; it belonged to Erivan and from 1828 to Russia.

## Still to do

- **Spanish, Russian and Arabic:** about 1,000 of the newest lines per language (mostly rulers and their notes) are not translated and appear in English.
- **Review:** no native speaker has read the translations yet.
- **Rulers:** none yet for Andorra, San Marino, Switzerland after 1814, Kutai, Buton, Pagaruyung, Lombok and a number of small states and colonies. Dates for Khiva before 1804, North Borneo, Banjar, Labuan and Wajo are approximate or exact only to the year. Many birth years are missing.
- **Aral Sea:** only its present-day remnants are drawn, also for the centuries when it was whole.

## How the borders are made

Hand-drawn or generalised shapes would leave gaps, overlaps and coloured sea. So at every moment the shapes are put on a fine grid where each cell gets one owner (on accidental overlap the smaller state wins). Narrow gaps between neighbours are closed, land far from every state stays empty, crumbs are joined to their neighbour, and the result is traced and smoothed so that both sides of a border share exactly the same line. Coasts are clipped to Natural Earth. For China from 1840 to 1951 the shapes are built from one dated list of who held which of 336 districts.

## Files

```
index.html           home screen
map.html             every map: ?r=<region>&lang=<language>&t=<year>
css/, js/            js/borders.js border engine (no page code, runs in node), js/engine.js interface,
                     js/world.js joins the shared world data, js/i18n.js languages
regions/             settings of each map: area, projection, eras, and the data files it loads
data/world/          states generated from Cliopatria (do not edit)
data/states/         hand-made states and corrections, shared by all maps
data/polities_*.js   the China map's states; data/emperors*.js its rulers
data/rulers/         rulers, linked to states by id
data/islands.js, data/islands/   who held each island and when
data/sources.js, data/sources/   the numbered sources
data/units/          building blocks for borders: provinces, districts
data/basemap/        coasts, rivers and lakes for each map
i18n/<language>/     interface, state names and texts
tools/               checks and generators, not needed to view the site
```

## Checks

```
node tools/check.js <region> [--all]    dated facts, overlaps, gaps, islands, rulers, sources, missing translations
node tools/snapshot.js <region>         compares every border with the saved reference
node tools/texts.js <region> <language> texts that still lack a translation
node tools/world.js                     counts the states again for the home screen
```

## How this was built

Architected and directed by Pengyue Wang, with Claude as an implementation assistant: boilerplate, test scaffolding, front-end visuals, and for the world maps also compiling, checking and translating the historical data. The engineering judgement is mine: the zero-dependency constraint, the keyframe model for shifting borders, the separation of historical data from the engine, and the decisions on which periods and features to build and how each should behave.

## Credits and licence

- State borders: [Cliopatria v0.2.2](https://github.com/Seshat-Global-History-Databank/cliopatria) (Seshat Global History Databank, CC BY 4.0), with changes.
- Coasts, rivers, lakes, islands and modern provinces: [Natural Earth](https://www.naturalearthdata.com) (public domain). Chinese districts from [geoBoundaries](https://www.geoboundaries.org).
- Some state names: Wikidata (CC0). Traditional Chinese was converted with the OpenCC dictionaries and corrected by hand.
- Every other source is listed under "Sources" on the maps.
- Licence of this repository: [PolyForm Noncommercial 1.0.0](https://polyformproject.org/licenses/noncommercial/1.0.0), see `LICENSE`. It does not replace the licences of the third-party data above.
