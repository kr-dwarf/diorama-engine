# Size chart

Since 0.78 the engine has one size chart, so that parts made by different hands look right side by side.
It lives in `engine/core/sizes.js`. `node tools/size-chart.mjs` measures every part against it, and
[the size table](size-table.md) lists them all.

**One cell is 2.5 m.** A grown person is about 1.7 m, so 0.68 cells tall.

Big things are shortened, as on a model railway: a part is at most 16 cells and a mover at most 2 × 4 cells,
so a bus, a ship or an airliner cannot be its true length. The chart says how long they should be on the board.

| Kind | Length (cells) | Height (cells) | In metres |
|---|---|---|---|
| Grown person | | 0.62–0.84 | 1.55 to 2.1 m, a hat included |
| Child | | 0.40–0.56 | 1 to 1.4 m |
| Car | 1.5–1.9 | 0.54–0.68 | 3.75 to 4.75 m long, about 1.5 m high |
| Small vehicle | 1–1.3 | 0.5–0.72 | 2.5 to 3.25 m long |
| Motorcycle | 0.8–0.92 | 0.4–0.62 | about 2.1 m long |
| Van | 1.8–2.4 | 0.84–1.1 | 4.5 to 6 m long, 2.1 to 2.75 m high |
| Bus | 3.2–4 | 1.12–1.3 | 8 to 10 m long (a 12 m bus shortened), about 3 m high |
| Lorry | 2.4–4 | 1.1–1.5 | 6 to 10 m long, 2.75 to 3.75 m high |
| Tracked vehicle | 2.4–3 | 0.88–1.06 | 6 to 7.5 m long, about 2.4 m high |
| Train | by its rails | 1.36–1.6 | 3.4 to 4 m high |
| Boat or ship | 2.4–4 | | 6 to 10 m on the board |
| Aircraft | 2.4–4 | | 6 to 10 m on the board |
| One floor | | 1.1–1.3 | 2.75 to 3.25 m a floor; a roof adds up to 1.4 cells |
| Tree | | 2.8–6.4 | 7 to 16 m |
| Street lamp | | 2.4–3.6 | 6 to 9 m |
| Highway lamp | | 3.2–4.8 | 8 to 12 m |
| Utility pole | | 3.2–4.4 | 8 to 11 m |
| Traffic light | | 1.8–2.4 | 4.5 to 6 m |
| Bench | | 0.4–0.5 | back 1 to 1.25 m high; the seat is at the height where people sit (0.79) |
| Postbox | | 0.48–0.6 | 1.2 to 1.5 m |
| Phone booth | | 0.88–0.96 | 2.2 to 2.4 m |
| Vending machine | | 0.7–0.76 | 1.75 to 1.9 m |
| Bus shelter | | 0.96–1.12 | 2.4 to 2.8 m |
| Fence | | 0.4–0.6 | 1 to 1.5 m |
| Noise barrier | | 1.2–2 | 3 to 5 m |
| Guardrail | | 0.28–0.34 | 0.7 to 0.85 m |

A building's height is its floors times 1.1 to 1.3, plus up to 1.4 for a roof. The floors come from the part's
`floors` setting, or for a building with a fixed number of floors from the list in `sizes.js`.
Landmarks, fantasy things, carts and most small props are listed in the table with their size but not checked.
Since 0.85 every part is one or the other: the table says "not checked" and why (landmark, fantasy, cart, prop or
structure) for those left out on purpose, and a new part can say the same with `sizeAs: 'free'`.

**How it is measured.** Each part's newest version is built once with its default settings. Length is how far it
reaches along z (the way a mover faces), height is its highest point. Hidden pieces count too.

**What happens next.** 0.78 only measures; no part changes. In 0.79 the parts outside the chart come back as new
versions (`name@2`), so a saved scene still opens with the old ones. A part made for the engine from now on should
fall inside the chart; `node tools/size-chart.mjs` shows whether it does.
