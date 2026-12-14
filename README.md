# Diorama Engine

[한국어](README.ko.md)

A tiny web 3D diorama engine. Type a grid size (a × b cells) and you get a ground to build on.
Parts such as trees, houses, buses, cars, boats and planes are small JavaScript files that an AI can write for you.
The engine checks each part before it goes in, and runs everything around it: time of day,
seasons, weather, mountains and sea, hills, roads, traffic lights, buses and cars on the roads, boats on the water and planes in the sky.

The engine owns the frame. Parts only plug in through one small contract, so a broken or
misbehaving part turns into a gray box instead of breaking the scene.

Version 0.40. Plain static files, no build step, no install. Three.js 0.170.0 is bundled.

## Try it

The short version, for people who already have Python:

```
python3 -m http.server 8765
```

Then open http://localhost:8765/ in your browser. New to GitHub or the command line? The next section goes step by step.

### On Windows: one double-click

After you have the files (step 1 below), double-click **`start-windows.bat`** in the folder. It:

1. finds Python, or Node.js if there is no Python;
2. starts a small web server for this folder that only your own computer can open;
3. opens the engine in Chrome, or in your default browser if Chrome is not installed.

Leave the black window open while you use the engine, and close it to stop. Nothing is installed and nothing is
changed on your computer. What the window may say:

- **Python was not found, and neither was Node.js:** install Python 3 from https://www.python.org/downloads/ and tick
  **Add python.exe to PATH** on the installer's first screen, then double-click the file again.
- **npx may ask to download "serve":** this happens only when there is Node.js but no Python. Type `y` and Enter.
- **Ports 8765 to 8774 are all in use:** another server is still running. Close its window and try again.
- If Windows shows a blue "Windows protected your PC" box, press **More info** and **Run anyway** only if you got the
  files from this project's GitHub page.

The launcher was written for Windows 10 and 11 but has not been tried on a real Windows computer yet. If it does not
work, the steps below do the same thing by hand.

### Step by step, from nothing

You need two things: the files on your computer, and a tiny local web server to show them. Nothing gets installed
into the project, and nothing is sent anywhere.

**1. Get the files.** Pick one of these.

- Without git: on the project's GitHub page press the green **Code** button, then **Download ZIP**. Unzip it somewhere
  easy to find, such as your Desktop. The folder is called `diorama-engine-main`.
- With git: open a terminal (on Windows, PowerShell or Command Prompt; on a Mac, the Terminal app) and run:

```
git clone https://github.com/kr-dwarf/diorama-engine.git
```

**2. Open a terminal in that folder.**

- Windows: open the folder in File Explorer, click the address bar, type `powershell` and press Enter.
- Mac: open Terminal, type `cd ` (with a space after it), drag the folder onto the Terminal window and press Enter.

Or move into it yourself. If you used git clone:

```
cd diorama-engine
```

If you downloaded the ZIP, the folder name is `diorama-engine-main` instead.

**3. Start a local server.** Use the line for your computer. Leave the window open while you use the engine.

Windows (PowerShell or Command Prompt):

```
python -m http.server 8765
```

If Windows says `python` is not found, try:

```
py -m http.server 8765
```

Mac:

```
python3 -m http.server 8765
```

No Python? If you have Node.js, this works on both:

```
npx serve -l 8765 .
```

If you use VS Code, the Live Server extension also works: open the folder, right-click `index.html` and choose
**Open with Live Server**.

**4. Open it in your browser.** Go to http://localhost:8765/. To open an example scene straight away:

- http://localhost:8765/?scene=harbor (a harbor with fishing piers)
- http://localhost:8765/?scene=small-town
- http://localhost:8765/?scene=joseon-village
- http://localhost:8765/?scene=city-1980s

**5. Look around.** Left-drag turns the view, right-drag moves it, the wheel zooms. The buttons at the bottom left
and the arrow keys do the same, and the house button goes back to the whole view.

**6. Stop it.** Click the terminal window and press Ctrl+C.

**Why not just double-click index.html?** The engine is made of JavaScript modules, and browsers refuse to run
modules from a `file://` address. The page tells you so if you try. The local server gives it a normal
`http://` address instead.

**Getting a newer version later.** If you used git clone, open a terminal in the folder and run:

```
git pull
```

If you used the ZIP, download it again and use the new folder. Your scenes are saved in the browser, not in the folder,
so they stay.

**If the parts show up as gray boxes.** A gray box means a part did not pass its check, and the page lists which parts
and why. Most often the files are from before 0.25 and were changed by git on Windows (line endings). Get version
0.25 or newer with the step above, then reload the page with Ctrl+F5 (Cmd+Shift+R on a Mac).

### Using it

- Moving the camera with a mouse: **left-drag** turns it, **right-drag** slides it along the ground, the **wheel** zooms toward the pointer.
  The view stays over the board.
  On a touchpad, click and drag to turn, swipe sideways with two fingers to turn, swipe up and down to zoom.
  The camera buttons at the bottom left and the **arrow keys**, **+**, **−** and **Home** do the same.
- On a phone or tablet: drag with one finger to turn, use two fingers to move and pinch to zoom.
- Tools: **Look**, **Place** (pick a part, rotate it, tap the ground; for a **Person**, design the look first and save the ones you like), **Edit** (tap something placed to change its settings, paint its colors, turn it, move it or remove it), the **undo and redo** arrows in the header (Ctrl+Z, Ctrl+Shift+Z), **Erase** (only what you tap),
  **Hill** (raise or lower), **Road** (tap a start and an end point; the **Rail** chip lays train tracks instead, and **Double rail** adds a passing loop beside a straight rail), **Land** (add mountains and set the sea), **Water** (put down ponds and rivers).
- The clock, the tools and the chosen tool's settings stay at the top of the panel. Season and weather, ground and
  examples, video and sharing, part checks and the scene file sit below in sections that fold; the panel remembers
  which ones you left open. On a computer the arrow in the panel's header folds the lower sections away.
- **Place** also has a **Sets** chip (0.33): a set puts several parts and roads down at once on empty land, such as a walled hanok yard, a short street with a bus stop or an old town market square. Turn it like a part; one undo takes the whole set away, and every piece can then be edited on its own.
- **Place** shows every part as a card with a small picture and its size in cells. The search box finds a part in
  every pack at once, by its English or Korean name.
- The panel can open an example scene, copy or paste the scene file (JSON), and copy or open a replay.
- The UI is in English or Korean. It follows the browser language; the language button switches it.

URL options: `?scene=small-town`, `?scene=island`, `?scene=harbor`, `?scene=joseon-village` or `?scene=city-1980s`, `?details=0` (no auto details), `?fresh` (ignore the saved scene), `?t=18` (stop the clock at 18:00),
`?season=winter`, `?weather=snow`, `?lang=ko`.

## What it does

- **Ground:** a × b grid, 4 to 400 cells per side, with soil sides and a plinth. Tile kinds: grass, path, soil, water, sand.
- **Terrain:** mountains from a few numbers (peaks, height, spread), one more with each tap; a sea on an edge or all around
  for an island, with wavy shores and sand beaches; water you put down cell by cell; rock and snow on high peaks.
- **Hills:** raise and lower the ground; parts sit at the right height and houses get a soil footing on slopes.
- **Roads:** straight roads 1 to 3 cells wide. The engine finds crossings and draws center lines and crosswalks.
- **Traffic lights:** every crossing runs the same cycle. A crossing with a traffic light next to it is signalized.
- **Movers:** parts with `kind: 'mover'`. Buses and cars drive in the right-hand lane with smooth speed changes
  (the Intelligent Driver Model, no physics engine): they ease up to red lights, keep a gap that grows with speed,
  slow down for turns and drive through crossings on a curve. A crossing is entered only when it is free and there
  is room to leave it, so a queue never blocks it. Each driver is a little calmer or brisker than the next. Boats (`travel: 'water'`) sail over
  the sea and painted water, keep off the shore and steer around each other. Planes (`travel: 'air'`) fly over
  the board at their own height, above the mountains, and bank into turns.
- **People:** walkers (`travel: 'foot'`) whose look you design: skin, hair, hair style, top, bottom and hat. Each has a
  home and a day: they leave home in the morning, go to the shop and come back with a bag (or now and then flowers), sit on benches, post letters,
  wait at bus stops and ride the bus to another stop, and go home in the evening. Rain, snow and fog keep more of them
  in. They walk on open ground, prefer crosswalks, wait at the curb for traffic, and vehicles stop for them. Parts say
  what can be done at them (`meta.does`: home, sit, wait, shop, post). Up to 60 people.
- **Time, seasons, weather:** a 24-hour clock with dawn, day, dusk and night; four seasons that recolor the ground;
  clear, cloudy, rain, snow and fog with a strength slider.
- **Validator:** every part is read, checked and built 9 times in a sandbox before it can enter a scene.
- **Part packs:** parts come in packs by era and style. **Today's town** holds the parts above and **Joseon village**
  holds a tiled-roof house, a thatched house, a stone wall, a crock terrace and a pine, and **1980s city** holds a red-brick row house, a corner store,
  a phone booth, a utility pole, coal briquettes and an old sedan, and **Medieval village** holds a timber-framed house, a castle tower, a windmill, a market stall,
  a well and a hay cart, and **Seaside town** holds a lighthouse, a fish market, a beach hut, a squid drying rack and a squid boat,
  and **Near-future city** holds a glass tower, a driverless shuttle, an EV charger, a drone pad and an unstaffed shop. The Place tool picks a pack, then a part. **Recent** shows the last parts you placed.
- **Your own parts from the page:** **My parts** turns what you want into a request for any AI, copies it, takes the code back,
  checks it with the same validator and keeps it in this browser. Such parts are named `my-<name>@<version>` and travel
  inside the scene file, so a scene you share still works elsewhere. Code that came with someone else's scene is held
  back as gray boxes until you choose to run it.
- **Scene files:** the whole diorama is one JSON file you can copy, paste and share. It pins the exact version of every part it uses.
- **Replays:** the engine runs on a fixed time step with its own random stream for each system, and logs every edit
  (placing, erasing, roads, terrain, time, season, weather). A replay rebuilds the same world step for step on any computer.
- **Auto details:** the engine reads the world and adds small things by itself: puddles on roads and paths when it rains,
  snow banks along roads in winter, short piers where land meets open water, flower beds beside houses and washing lines
  between houses that stand close together. They are only for looks (they take no cells and are not saved), come from
  the scene seed so the same scene always gets the same details, and can be switched off with **Details**.
- **Video and sharing:** a video script is a small JSON file (an AI can write it from the **Copy AI prompt** button)
  with camera shots (orbit, top, fly, fixed and follow a mover or person), blends between shots, and cues that change
  the clock, season and weather. The engine plays it frame by frame at its fixed step and saves a WebM video or a GIF,
  so the same scene and script give the same video. A building timelapse replays your edits over the length of the
  video. **Copy share link** packs the scene and where the camera stands into the link itself.

## Parts

| Part | Size | What it does |
|---|---|---|
| `tree-basic@1` | 2×2 | Blossom in spring, autumn colors, bare and snowy in winter |
| `house-basic@1` | 2×2 | 1 or 2 floors, windows light up at night and in bad weather, snow on the roof |
| `streetlamp@1` | 1×1 | On from dusk to dawn and in fog, with a pool of light |
| `traffic-light@1` | 1×1 | Two heads that follow the traffic cycle |
| `bus-basic@1` | 1×2 mover | Four colors, headlights and cabin lights at night |
| `car-basic@1` | 1×1 mover | Small generic car (sedan or hatchback, no brand), six colors, head and tail lights at night |
| `boat-basic@1` | 1×2 mover (water) | Fishing boat or sailboat, four colors, rocks on the water, lamp at night |
| `plane-basic@1` | 2×2 mover (air) | Small propeller plane, four colors, spinning propeller, wingtip lights and a blinking tail light |
| `house-basic@2` | 2×2 | Like @1, plus a brick chimney that smokes when it is cold, a door step, a porch light and window sills |
| `bench@1` | 1×1 | Wooden bench on iron legs, snow on the seat in winter |
| `fence@1` | 1×1 | Low picket fence, white or plain wood; joins the fences next to it and turns at corners; snow on the top rail |
| `fence-gate@1` | 1×1 | Two-leaf picket gate that fits into a run of fences; open by day, shut at night (or always open or shut); people walk through |
| `postbox@1` | 1×1 | Generic red post box (no logo), snow on top in winter |
| `bus-stop@1` | 2×1 | Shelter with a glass back, bench and sign pole; roof light at night |
| `truck-basic@1` | 1×2 mover | Generic box truck (no brand or lettering), five box colors, two cab colors, head and tail lights |
| `shop-basic@1` | 2×2 | Corner shop with a striped awning and a blank sign (no brand), shop window lit in opening hours after dark; people shop here |
| `school@1` | 3×2 | Two-storey school with a clock tower, a flag and rows of windows (no name or crest); children walk here in the morning |
| `fishing-pier@1` | 1×2 at the shore | A small wooden pier with rails, two fish crates to sit on, rods with bobbing floats and a lantern; its front goes over the water and people fish from it on dry days |
| `person-basic@1` | 1×1 mover (foot) | A person with a designed look (5 skins, 6 hair colors, 3 hair styles, 8 tops, 5 bottoms, 3 hats) who walks, stands, sits and carries a letter or a bag |
| `child@1` | 1×1 mover (foot) | A child with the same look choices, a backpack and a yellow cap; walks to the nearest school in the morning and comes out in the afternoon |
| `person-basic@2`, `child@2` | 1×1 mover (foot) | The same person and child drawn in 7 meshes instead of 14 and 15 (0.35); used by the example scenes, the packs and new people |
| `test-too-tall@1` | 1×1 | Fails the checks on purpose, to show the gray box |

The Joseon village pack:

| Part | Size | What it does |
|---|---|---|
| `hanok@1` | 3×3 | Tiled-roof house on a stone base with upturned eaves, paper doors that glow after dark, a side chimney that smokes on cold mornings and evenings, snow on the roof |
| `choga@1` | 2×2 | Thatched house with mud walls, a rope-tied straw roof in three shades, chimney smoke, snow on the roof |
| `stone-wall@2` | 1×1 | A stone wall cell, bare or with a small tiled cap, that joins the walls next to it: straight runs, corners, T and cross; snow on top in winter (`stone-wall@1`, which does not join, still loads in old scenes) |
| `wall-gate@1` | 1×1 | Roofed wooden gate with stone piers that fits into a run of stone walls; doors open by day and shut at night (or always open or shut); people walk through; snow on the roof |
| `jangdokdae@1` | 2×1 | Crock terrace: three to six lidded crocks on a stone stand, snow on the lids |
| `pine-tree@1` | 2×2 | Bent pine with layered branches, green all year, snow in winter, sways a little |

The 1980s city pack:

| Part | Size | What it does |
|---|---|---|
| `villa@1` | 2×2 | Red-brick row house of 2 or 3 floors, flat roof with a parapet and a round water tank, balconies with iron railings, an entrance canopy and lamp; windows light up after dark, snow on the roof. People live here |
| `corner-store@1` | 2×1 | Neighborhood store with sliding glass doors, a corrugated canopy, a blank sign and crates by the door; open 7:00 to 23:00, glows after dark while open, rolling shutter down while closed. People shop here |
| `phone-booth@1` | 1×1 | Glass phone booth in orange, blue or red, a phone on the back wall, a roof light at night |
| `utility-pole@1` | 1×1 | Concrete pole with a crossarm and insulators, an optional transformer and street light |
| `briquette-stack@1` | 1×1 | Coal briquettes stacked under a lean-to of planks, with a few spent ones beside it |
| `retro-car@1` | 1×1 mover | Boxy 1980s sedan (no brand) in five colors, chrome bumpers and square lights |

The medieval village pack:

| Part | Size | What it does |
|---|---|---|
| `timber-house@1` | 2×2 | Timber-framed house of 1 or 2 floors, stone ground floor, jutting plaster upper floor, red tile, straw or slate roof and a chimney; windows light up after dark and in rain and fog, snow on the roof. People live here |
| `castle-tower@1` | 2×2 | Round stone tower with arrow slits, open battlements with a plain flag in one of three colors or a pointed slate roof; the flag flaps harder in rain and snow, and the slits glow at night |
| `windmill@1` | 3×2 | White plaster windmill on a stone base with four lattice sails in cream or red cloth that turn faster in wind and rain and slowly in fog; a lit window at night, snow on the cap |
| `market-stall@1` | 2×1 | Stall with a striped awning in three colors; open 7:00 to 19:00 with goods out, covered while closed. People shop here |
| `well@1` | 1×1 | Stone well with a small shingle roof, a crank, a rope and a bucket, snow on the roof |
| `hay-cart@1` | 1×2 | Two-wheeled cart piled with hay, darker in rain and a little browner in autumn |

The seaside town pack:

| Part | Size | What it does |
|---|---|---|
| `lighthouse@1` | 2×2 | Striped lighthouse (red, black or blue) with a gallery and a glass lantern; after dark and in fog or rain the lamp glows and two beams sweep around, snow on the gallery |
| `fish-market@1` | 2×2 | Open market hall with ice tables of fish, crabs and squid, open 5:00 to 14:00, blue tarps while closed and bulbs after dark. People shop here |
| `beach-hut@1` | 1×1 | Small hut on stilts in four colors with a round window that glows at night. People live here |
| `net-rack@1` | 2×1 | Drying rack with a row of squid or a net that sways in the wind; the squid come in when it rains or snows |
| `fishing-boat@1` | 1×2 mover | Small squid boat with a wheelhouse, a mast with pennants and a string of lamp bulbs that glow at night and in fog; sails the water |

The near-future city pack:

| Part | Size | What it does |
|---|---|---|
| `glass-tower@1` | 2×2 | Glass tower of 3 to 8 floors in three tints with lit floors at night, a canopy, a roof garden, solar panels and a blinking beacon. People live here |
| `shuttle@1` | 1×1 mover | Small driverless shuttle (no brand) in four colors with light strips and a turning sensor on the roof; drives the roads |
| `charger@1` | 1×1 | EV charger under a small canopy with a cable; its ring of light breathes after dark |
| `drone-pad@1` | 1×1 | Pad with a delivery drone that lifts off, hovers and lands every 20 seconds; it stays down in rain or fog |
| `smart-kiosk@1` | 2×1 | Unstaffed shop with a lit glass front, a screen and a colored sign band. People shop here |

The `@1` parts are frozen: they never change. A new look or behavior becomes a new version (`tree-basic@2`).
`parts/frozen.json` keeps their fingerprints and `npm test` checks them.

## Make your own part with an AI

In the page: choose **Place**, then **My parts**, then **+ Make a part with AI**. Describe the part, copy the request,
paste the AI's answer back, **Check** it and choose **Add to my parts**. It stays in this browser and goes into scenes you save.

As a file:

1. Paste all of [`prompts/part-request.md`](prompts/part-request.md) into any AI chat and describe your part at the bottom.
2. Save the answer as `parts/<name>@<version>/part.js`.
3. Run `node tools/check-part.mjs parts/<name>@<version>/part.js`. If it fails, give the output back to the AI.
4. When it passes, add it to a scene file. See [`docs/usage.md`](docs/usage.md).

The rules a part must follow are in [`docs/part-contract.md`](docs/part-contract.md).

## Folders

```
index.html            the page
start-windows.bat     double-click on Windows to start a local server and open the engine (0.27)
CHANGELOG.md          what changed in each version
app/                  the control panel (uses the engine's public API), part picker and UI text
engine/core/          engine, signal bus, random numbers, scene format, repeated parts drawn together,
                      still pieces drawn together (merge.js) and the set format (set.js)
engine/video/         video scripts, recorder, GIF and WebM writers, share links
engine/ground/        grid, hills, seasonal ground colors, road cells
engine/roads/         road network (crossings, edges, lanes)
engine/systems/       clock, season, weather, sky and light, traffic lights, movers
engine/validator/     part validator
engine/palette/       shared colors and materials
parts/<name@ver>/     parts
packs/                part packs by era and style (today, joseon, eighties)
sets/                 architecture sets: parts and roads laid out together (hanok-yard, bus-corner, market-square, alley-1980s, future-block, farmstead, fishing-quay, station-square, shop-street)
scenes/               example scenes (demo, small-town, island, harbor, joseon-village, city-1980s, railway-town, steam-valley, ...)
docs/                 usage guide and part contract
prompts/              the part request and the video script request to give an AI
tools/                part checker, set checker, part freezer, a profiler (profile.mjs), a timer for big grounds
                      and serve.py (the launcher's server)
test/                 tests (npm test, Node 18+)
vendor/               Three.js 0.170.0 (MIT)
```

## Tests

```
npm test
```

Runs the validator on every part, checks frozen parts, opens every example scene without a browser
and moves the buses, cars and boats for three minutes, and tests road erasing, terrain, smooth driving, boats and planes, the fixed time step, replays, manifests and pinned parts,
and people (a day out, going home at night, buses with riders, vehicles stopping for people, replays), and video
(script checks, camera paths, cues on time, timelapses, the GIF and WebM writers and share links), and big grounds
(up to 400 x 400, repeated parts drawn together, shadows that follow the view), and packs and parts made in the page
(pack files, the Joseon parts reacting to weather, checking pasted code, holding a shared scene's code until it is trusted),
and editing placed parts with undo and redo (settings, turning, moving, replays), and the medieval village (its parts
reacting to time and weather, people going home and to the stalls), the camera staying over the board and light mode,
and the seaside town and near-future city (their scenes, the lighthouse beam, the drone in the rain) and painting
(colors that survive saving, copying, undo and the seasons, painted copies never batched), and the profiler, still
pieces drawn together (fewer meshes, the same triangles in the same colors) and sets (every turn, empty land only, one undo).

## Roadmap

Version 0.5 was the first public release, 0.6 added the terrain generator, 0.7 boats and planes, 0.8 smooth cars and
0.9 the foundation, 0.10 the first detailed parts and auto details, 0.11 people, 0.12 video and sharing, 0.13 grounds up to 200 x 200, 0.14 part packs and parts made in the page, 0.15 the 1980s city pack, 0.16 a cleaner panel with a part
picker that has pictures and search, 0.17 editing placed parts, 0.18 moving them, 0.19 undo and redo, 0.20 undo for the land, 0.21 copy and paste, 0.22 rows, 0.23 walls that join, 0.24 gates, 0.25 children who walk to school, 0.26 fishing at the harbor, 0.27 more things to carry and a Windows launcher, 0.28 grounds up to 400 x 400 0.29 a medieval village pack, a tidier panel, camera feel and light mode, 0.30 a seaside town, a near-future city and painting placed parts, 0.31 trains, rails, stations and level crossings with a lighter picture on laptops, 0.32 junction signals, double track, bridges and a steam railway pack, 0.33 the first step on both tracks below (architecture sets, and still pieces drawn together), 0.34 a market square set, pieces joined inside moving groups and a long-run check, 0.35 people drawn with fewer meshes and a 1980s alley set, 0.36 colors joined into corners for every part (fewer vehicle meshes) and a near-future block set, 0.37 copies that come out the same drawn together and a country farmstead set, 0.38 big towns that open fast again and a fishing quay set, 0.39 leaving out what the camera cannot see, rough far copies and a station square set, and 0.40 a lighter shadow pass and a shop street set. Next, one version at a time:

1. **Foundation (0.9, done; edge connectors, color slots and era tags come with the detailed parts):** a fixed time step, separate seeds per system (weather, movers, details), an event log of what was
   placed, erased and changed so a scene can replay from the start, a declarative manifest beside each part
   (footprint, edge connectors, behavior tags, color slots, era and style, budget) and part fingerprints pinned in the
   scene file so a changed part never silently changes your scene. Replays, video and people all build on this.
2. **Detailed parts and auto-detail (0.10 did chimneys, a bench, post box, bus stop and truck, and puddles, snow banks,
   piers, flower beds and washing lines; 0.14 did the pack format and adding AI-made parts from the page; still to come:
   the rest below):** chimneys and other real-world props, more kinds of vehicles, and details that read their surroundings (yards in enclosed cells, washing
   lines between close walls, steps on height changes, piers at the water, puddles in rain and snow that piles up).
   Real-world-style vehicles look like their kind without brand names or logos.
3. **People and destinations (0.11 did people with a designed look, a shop, homes, benches, the post box and bus
   riders, letters and shopping bags; 0.25 a school and children who walk to it; 0.26 fishing at the harbor; 0.27 a catch of fish, flowers and umbrellas):** people you design and save, who walk sidewalks and crosswalks and pick up and put
   down things. Parts declare what can be done at them (sit, fish, shop, wait), people pick where to go by the clock
   and the weather, and trips from homes to shops, schools and the harbor give buses passengers. No money or economy.
4. **Video mode and sharing (0.12, done; MP4 and recording in the browser's own screen size may follow):** an AI writes a script (cameras, staging, weather and clock), the engine renders it
   frame by frame at a fixed step and exports video. Follow cameras, build timelapses from the event log, GIFs,
   and scenes with their camera in a link.
5. **UI/UX overhaul** once the features pile up.
6. **Two tracks together, after 0.32:** each version takes one step on both.
   - **Architecture sets:** bundles of buildings and props that belong together (a street of shops, a farmstead, a
     temple yard, a station square and so on), placed as one set and then edited piece by piece. 0.33 did the set
     format and the first two sets (a hanok yard and a bus corner), 0.34 a market square, 0.35 a 1980s alley, 0.36 a near-future block, 0.37 a country farmstead, 0.38 a fishing quay, 0.39 a station square, 0.40 a shop street; more sets come one or two
     at a time.
   - **Stability, speed and structure:** fewer draw calls and less work per picture, steady memory on long runs,
     and a cleaner way for sets to declare their parts, their layout and what they connect to, so adding a set does
     not touch the engine. 0.33 added a profiler and found the cost is the number of meshes drawn, not the CPU work
     (under 0.4 ms a step even on a 200 x 200 town), so pieces that never move are now drawn together: busy scenes
     draw about half as many meshes. Sets declare their parts, layout and roads in a file. 0.34 joins pieces inside the
     group that moves them (sails, wheels, limbs: 10 to 100 fewer meshes per scene) and adds a long-run check that
     shows memory and meshes staying level. 0.35 draws each person in 7 meshes instead of 14 or 15 with new
     versions of the person parts (60 to 100 fewer meshes per scene). 0.36 joins pieces that differ only in color
     for every part (a car in 5 meshes, a steam train in about 15; busy scenes 70 to 230 fewer meshes). 0.37 draws copies that come out exactly the same together from two
     copies on, with the same picture (8 to 80 fewer meshes per scene). 0.38 opens big towns as fast as 0.36 again by drawing
     them from look-alikes first and refining to exact shapes over the next pictures. 0.39 leaves out parts too small to see or off screen and draws
     far copies from a rough shape (a 400 x 400 town draws 35 percent fewer triangles from the whole ground and 44 percent fewer close to a street).
     0.40 drops the shadows of far copies and draws middle-distance shadows from the rough shape (about half the shadow
     work in big towns). Next on this track: a full check of the engine for what to clean up and speed up.
   - **Bigger ground only after that:** grounds larger than 400 x 400 wait until the stability track shows that
     big worlds stay smooth on an ordinary laptop.
7. **One-step start on Windows (later):** install once, then open it in Chrome with one step (a start script that runs
   the local server and opens the page), so nobody has to type server commands. The engine keeps growing in the
   browser until then.

Deliberately left out: an economy, a physics engine, gridless building, a race for photorealism, endless worlds,
token-gated data or platform-bound sharing, and unlocks or scores switched on by default.

**Era and style packs.** The engine fills up with part packs in different eras and styles (today's town,
a Joseon-era village, a 1980s city, a near-future city, a Western medieval village, a seaside town), and anyone
can fill in whatever else they want with an AI, so each scene becomes its own sandbox. 0.14 added the pack format,
today's town, the Joseon village and adding AI-made parts from the page; 0.15 added the 1980s city; 0.29 added the medieval village; 0.30 added the seaside town and the near-future city; 0.31 added the railway; 0.32 added the steam railway. Packs keep
growing one at a time.

Along the way: editing a placed model (0.17 did settings and turning, 0.18 moving a part to another spot, 0.19 undo
and redo of placing, erasing, changing and moving, 0.20 undo for hills, roads, mountains, the sea and water, 0.21 copy and paste, 0.22 placing in rows, 0.23 walls and fences that join at corners, 0.24 gates in them, 0.30 painting a placed part's colors).

## License

MIT. Three.js in `vendor/` is under its own MIT license (`vendor/THREE-LICENSE`).
