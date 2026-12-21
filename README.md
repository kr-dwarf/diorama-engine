# Diorama Engine

[한국어](README.ko.md)

A tiny web 3D diorama engine. Type a grid size (a × b cells) and you get a ground to build on.
Parts such as trees, houses, buses, cars, boats and planes are small JavaScript files that an AI can write for you.
The engine checks each part before it goes in, and runs everything around it: time of day,
seasons, weather, mountains and sea, hills, roads, traffic lights, buses and cars on the roads, boats on the water and planes in the sky.

The engine owns the frame. Parts only plug in through one small contract, so a broken or
misbehaving part turns into a gray box instead of breaking the scene.

Version 0.94. Plain static files, no build step, no install. Three.js 0.170.0 is bundled.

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

### As a desktop app (0.67)

The `desktop/` folder makes the engine an app with its own window, for Windows, macOS and Linux (made with Electron).
It opens the engine from its own files, needs no web server and sends nothing to the internet; links to web pages open
in your browser. It gives the page more memory than a browser tab usually has, which helps on big land.

You need Node.js 22.12 or newer (https://nodejs.org/). The first time, about 200 MB of Electron is downloaded into
`desktop/node_modules`, and nothing is installed anywhere else.

- **Windows:** double-click **`desktop/start-desktop-windows.bat`**.
- **Any computer:** in a terminal, `cd desktop`, then `npm install` once, then `npm start`.
- **An installer for your own computer:** `npm run dist` in `desktop/` puts one in `desktop/dist/` (Windows: setup and
  portable .exe; macOS: .dmg; Linux: AppImage). It is not signed, so Windows and macOS warn the first time you open it.

No installers are published yet. The app was written for Windows 10 and 11, macOS and Linux but has not been tried on
a real computer yet; if it does not open, the web page above works the same.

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

- Moving the camera with a mouse: **left-drag** turns it, **right-drag** slides it along the ground, the **wheel** zooms straight in and out
  toward the middle of the view, and **Ctrl+wheel** zooms toward the pointer. The view stays over the board, and a
  zoom slows down as it nears the nearest or farthest distance.
  On a touchpad, click and drag to turn, swipe sideways with two fingers to turn, swipe up and down to zoom.
  The camera buttons at the bottom left and the **arrow keys**, **+**, **−** and **Home** do the same.
- On a phone or tablet: drag with one finger to turn, use two fingers to move and pinch to zoom.
- Tools: **Look**, **Place** (pick a part, rotate it, tap the ground; for a **Person**, design the look first and save the ones you like), **Edit** (tap something placed to change its settings, paint its colors, turn it, move it or remove it), the **undo and redo** arrows in the header (Ctrl+Z, Ctrl+Shift+Z), **Erase** (only what you tap),
  **Hill** (raise or lower), **Road** (tap a start and an end point; the **Rail** chip lays train tracks instead, and **Double rail** adds a passing loop beside a straight rail), **Land** (add mountains and set the sea), **Water** (put down ponds and rivers).
- The clock, the tools and the chosen tool's settings stay at the top of the panel. Season and weather, ground and
  examples, video and sharing, part checks and the scene file sit below in sections that fold; the panel remembers
  which ones you left open. On a computer the arrow in the panel's header folds the lower sections away.
- On a computer (0.92) Season and weather, Ground and examples, My scenes and Video show only with **Look**; with any
  other tool the tool's box takes the whole height of the panel, and Place's part cards fill it. Season and weather
  and Ground and examples start folded there. A screen 1200 px wide or more gets a wider panel.
- **Place** also has a **Sets** chip (0.33): a set puts several parts and roads down at once on empty land, such as a walled hanok yard, a short street with a bus stop or an old town market square. Turn it like a part; one undo takes the whole set away, and every piece can then be edited on its own.
- **Place** shows every part as a card with a small picture and its size in cells. The search box finds a part in
  every pack at once, by its English or Korean name.
- The panel can open an example scene, copy or paste the scene file (JSON), and copy or open a replay.
- The UI is in English or Korean. It follows the browser language; the language button switches it.

URL options: `?scene=small-town`, `?scene=island`, `?scene=harbor`, `?scene=joseon-village` or `?scene=city-1980s`, `?details=0` (no auto details), `?fresh` (ignore the saved scene), `?t=18` (stop the clock at 18:00),
`?season=winter`, `?weather=snow`, `?lang=ko`.

## What it does

- **Ground:** a × b grid, 4 to 2000 cells per side (over 400 is for a computer), with soil sides and a plinth. Tile kinds: grass, path, soil, water, sand.
- **Terrain:** mountains from a few numbers (peaks, height, spread), one more with each tap; a sea on an edge or all around
  for an island, with wavy shores and sand beaches; water you put down cell by cell; rock and snow on high peaks.
- **Hills:** raise and lower the ground; parts sit at the right height and houses get a soil footing on slopes.
- **Roads:** straight roads 1 to 3 cells wide. The engine finds crossings and draws center lines and crosswalks.
  A road drawn over water gets a bridge (0.59): a short one on piers over a stream, a long one with two towers and
  cables over a river of 6 cells or more, high enough for boats to pass under its middle. A road can cross up to 24
  cells of water, from land to land. A road drawn through a high hill goes into a tunnel with a lit portal at each
  end, and vehicles drive out of sight inside. Roads cannot cross each other on a bridge or in a tunnel. A road drawn
  a cell short of another one reaches it, and a dead end is round.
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
  what can be done at them (`meta.does`: home, sit, wait, shop, post, work). People with a job (0.53) go to work in their
  working hours: a police officer to a police box, a doctor or nurse to a clinic, a cook to a restaurant; mail carriers,
  street cleaners and farmers make rounds between places. Up to 60 people.
- **Time, seasons, weather:** a 24-hour clock with dawn, day, dusk and night; four seasons that recolor the ground;
  clear, cloudy, rain, snow and fog with a strength slider.
- **Validator:** every part is read, checked and built 9 times in a sandbox before it can enter a scene.
- **Part packs:** parts come in packs by era and style. **Today's town** holds the parts above and **Joseon village**
  holds a tiled-roof house, a thatched house, a stone wall, a crock terrace, a pine, a pavilion, a water mill, a treadle mill,
  guardian posts, a bird pole, a straw stack, an ox cart and a sailing boat, and **1980s city** holds a red-brick row house, a corner store,
  a phone booth, a utility pole, coal briquettes, an old sedan, a bathhouse, an apartment block, a tent bar, a playground, a delivery motorbike, bottle crates, a three-wheeled truck and a city bus, and **Medieval village** holds a timber-framed house, a castle tower, a windmill, a market stall,
  a well, a hay cart, a blacksmith's forge, a chapel, a gatehouse, a bread oven, beehives, a vegetable garden, a horse cart, a cog ship and a flying dragon, and **Seaside town** holds a lighthouse, a fish market, a beach hut, a squid drying rack, a squid boat, a tetrapod breakwater, a raw fish restaurant, a fishing gear pile, gulls on posts, a beach parasol, a lifeguard tower, a car ferry and a seaplane,
  and **Near-future city** holds a glass tower, a driverless shuttle, an EV charger, a drone pad, an unstaffed shop, a vertical farm, a small wind turbine, a parcel locker, a sweeping robot, an e-scooter dock, a pocket park, an air taxi and a delivery pod, and **Railway** holds a commuter train, a diesel train, a station, a halt platform, buffer stops, noise barriers, a bike rack, containers, a freight shed and a container truck, and **Steam railway** holds a steam train, an old station, a water tower, a signal box, semaphore signals, oil lamps, a station barrow, a coal stage, a goods shed, a biplane and a paddle steamer, and **People of the world** holds people in hanbok, kimono, qipao, ao dai, sari, boubou, deel, Andean poncho, kilt and Alpine tracht, with any skin and hair, and **City hall square** holds a city hall, clerks who work there, a library, a clock tower, a fountain, a notice board, flower planters and a sculpture, and **Airport** holds a runway, airliners that land on it, a terminal where pilots work, a control tower, a hangar where ground crew work, a windsock, boarding stairs and baggage tugs, and **Army base** holds barracks, a guard post, a watchtower, a field tent, sandbags, supply crates, an obstacle course, army trucks, a scout car, a tank and soldiers who work there, and **Tunnels and bridges** holds a tanker truck, a car carrier, a motorcycle, a camper van, guardrails, traffic cones, a road sign gantry with plain arrows and highway lamps, with buses, trucks, cars and boats to drive over and through, and **Landmarks** holds an iron lattice tower, a torch statue, a leaning tower, a pyramid, a stone pagoda, an old arena, a sail-roof hall, a palace gate, a city tower, a stone circle and tour guides, look-alikes with no logos or lettering, which people walk to and look at, and **Fantasy** holds a wizard tower, a stone portal, a crystal cluster, a mushroom house, a floating island, a fairy ring, an elder tree, a potion stall, a glowing stone, wizards and a griffin, where people step into one portal and come out of another. The Place tool picks a pack, then a part. **Recent** shows the last parts you placed.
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
| `ginkgo@1` | 2×2 | Tall ginkgo; bright yellow in autumn with a yellow carpet of leaves, snowy in winter |
| `cherry-tree@1` | 2×2 | Cherry tree; pink blossom and fallen petals in spring |
| `maple-tree@1` | 2×2 | Maple; red, orange or crimson in autumn (`tint`), with fallen leaves |
| `oak-tree@1` | 2×2 | Broad round oak; brown in autumn, bare and snowy in winter |
| `persimmon-tree@1` | 2×2 | Persimmon tree; orange fruit in autumn that stays on the bare branches in winter |
| `willow@1` | 2×2 | Weeping willow with long hanging branches |
| `birch@1` | 1×1 | Slim white birch; yellow in autumn |
| `fir-tree@1` | 2×2 | Evergreen fir in tiers; snow on its tiers in winter |
| `palm-tree@1` | 2×2 | Leaning palm with coconuts; green all year |
| `bamboo@1` | 1×1 | Clump of jointed bamboo canes; green all year |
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
| `convenience-store@1` | 2×1 | Small all-hours store with a lit glass front, shelves, a blank colored band and a table under a parasol out front; three band colors |
| `gas-station@1` | 2×2 | Filling station with a canopy whose underside lights after dark, two pump islands, a small shop and a blank sign pole; three accent colors, no prices or text |
| `fire-station@1` | 2×2 | Red and white two-storey fire station with two garage doors, a hose-drying tower and a fire engine parked out front; windows and door lamps glow after dark |
| `vending-machine@1` | 1×1 | Two drink machines with windows of colored cans that glow after dark, and a can bin; three colors, no brand |
| `recycling-bins@1` | 1×1 | Four sorting bins in different colors under a light roof, with flattened boxes stacked beside them |
| `outdoor-gym@1` | 2×1 | Park exercise machines on a rubber mat: an air walker whose pedals swing on dry days, a waist twister, a pull-up bar and a sit-up bench; three color pairs |
| `person-basic@1` | 1×1 mover (foot) | A person with a designed look (5 skins, 6 hair colors, 3 hair styles, 8 tops, 5 bottoms, 3 hats) who walks, stands, sits and carries a letter or a bag |
| `child@1` | 1×1 mover (foot) | A child with the same look choices, a backpack and a yellow cap; walks to the nearest school in the morning and comes out in the afternoon |
| `person-basic@2`, `child@2` | 1×1 mover (foot) | The same person and child drawn in 7 meshes instead of 14 and 15 (0.35); used by the example scenes, the packs and new people |
| `test-too-tall@1` | 1×1 | Fails the checks on purpose, to show the gray box |
| `taxi@1` | 1×1 mover | Taxi with a roof sign that lights after dark and in rain or fog; three colors |
| `police-officer@1` | 1×1 mover (foot) | Police officer in a navy uniform and peaked cap, no badge; works at a police box, one waving an orange baton out front, the others inside |
| `firefighter@1` | 1×1 mover (foot) | Firefighter in a dark coat with reflective bands and a red helmet; works at the fire station, two with a hose out front |
| `doctor@1` | 1×1 mover (foot) | Doctor in a white coat with a stethoscope; works at a clinic |
| `nurse@1` | 1×1 mover (foot) | Nurse in teal scrubs holding a clipboard at work; works at a clinic |
| `cook@1` | 1×1 mover (foot) | Cook in a white jacket, apron and tall hat; works at restaurants, tent bars and bread ovens |
| `shopkeeper@1` | 1×1 mover (foot) | Shopkeeper in a plain green apron (`top` picks the shirt); works at shops, stores, stalls and fish markets |
| `teacher@1` | 1×1 mover (foot) | Teacher in a cardigan with a book at work (`top` picks the color); works at school |
| `mail-carrier@1` | 1×1 mover (foot) | Mail carrier in a red jacket and cap with a satchel; makes rounds between post boxes and holds up a letter at each |
| `street-cleaner@1` | 1×1 mover (foot) | Street cleaner in an orange top with bright bands and a long broom; makes rounds between benches, bus stops, lamps and recycling corners |
| `farmer@1` | 1×1 mover (foot) | Farmer in a straw hat with a hoe; makes rounds between gardens, straw stacks, beehives and wells (Joseon and medieval packs) |
| `hanbok@1` | 1×1 mover (foot) | Person in hanbok: short jacket with a tie ribbon over a full skirt (cut 0) or trousers (cut 1); four colors; any skin and hair (world, today and Joseon packs) |
| `kimono@1` | 1×1 mover (foot) | Person in kimono: straight robe, deep sleeves, crossing collar, wide sash; four colors; any skin and hair (world pack) |
| `qipao@1` | 1×1 mover (foot) | Person in qipao: fitted knee-length dress, standing collar, knotted buttons; four colors; any skin and hair (world pack) |
| `ao-dai@1` | 1×1 mover (foot) | Person in ao dai: long fitted tunic in front and back panels over loose trousers; four colors; any skin and hair (world pack) |
| `sari@1` | 1×1 mover (foot) | Person in sari: wrapped skirt with a bright border, the loose end over the left shoulder; four colors; any skin and hair (world pack) |
| `boubou@1` | 1×1 mover (foot) | Person in boubou: wide robe with broad sleeves and embroidery at the neck and chest; four colors; any skin and hair (world pack) |
| `deel@1` | 1×1 mover (foot) | Person in deel: long wrapped robe, bright sash, tall boots; four colors; any skin and hair (world pack) |
| `poncho@1` | 1×1 mover (foot) | Person in a woven Andean poncho with bands of color over a dark sweater; four colors; any skin and hair (world pack) |
| `kilt@1` | 1×1 mover (foot) | Person in a checked kilt with a sporran, knee socks and a jumper; four colors; any skin and hair (world pack) |
| `tracht@1` | 1×1 mover (foot) | Person in Alpine tracht: dirndl with apron (cut 0) or leather shorts with braces (cut 1); four colors; any skin and hair (world pack) |
| `police-box@1` | 1×1 | Small white police box with a navy roof, a light bar and lit windows after dark; no crest or text |
| `clinic@1` | 2×1 | One-storey neighborhood clinic, cream with a teal band, glass doors and lit windows after dark; no sign or cross |
| `helicopter@1` | 2×2 mover (air) | Small helicopter with a spinning main and tail rotor and a blinking beacon; three colors |

The Joseon village pack:

| Part | Size | What it does |
|---|---|---|
| `hanok@1` | 3×3 | Tiled-roof house on a stone base with upturned eaves, paper doors that glow after dark, a side chimney that smokes on cold mornings and evenings, snow on the roof |
| `choga@1` | 2×2 | Thatched house with mud walls, a rope-tied straw roof in three shades, chimney smoke, snow on the roof |
| `stone-wall@2` | 1×1 | A stone wall cell, bare or with a small tiled cap, that joins the walls next to it: straight runs, corners, T and cross; snow on top in winter (`stone-wall@1`, which does not join, still loads in old scenes) |
| `wall-gate@1` | 1×1 | Roofed wooden gate with stone piers that fits into a run of stone walls; doors open by day and shut at night (or always open or shut); people walk through; snow on the roof |
| `jangdokdae@1` | 2×1 | Crock terrace: three to six lidded crocks on a stone stand, snow on the lids |
| `pine-tree@1` | 2×2 | Bent pine with layered branches, green all year, snow in winter, sways a little |
| `jeongja@1` | 2×2 | Open pavilion: raised wooden floor with a low rail, four round posts, a hipped tile roof with upturned corners, a paper lantern that glows after dark, snow on the roof |
| `watermill@1` | 2×2 | Water mill: a small straw-roofed mill house, a big wheel that turns under a wooden trough, a stone basin; in winter the water freezes and the wheel stops |
| `treadle-mill@1` | 2×1 | Treadle mill: a long beam on a pivot whose pestle rises and drops into a stone mortar by day and rests at night and in rain, under a straw shed or in the open |
| `jangseung@1` | 1×1 | A pair of carved guardian posts with big eyes and grins, one with a tall hat, plain or painted faces, no writing; snow on the heads |
| `sotdae@1` | 1×1 | Bird pole: a tall pole in a heap of stones with one to three carved birds on top; snow on their backs |
| `straw-stack@1` | 1×1 | Round rice-straw stack with a pointed cap and two ropes, golden in autumn and grayer the rest of the year, snow on the cap |
| `ox-cart@1` | 1×2 mover | Ox pulling a two-wheeled cart of rice sacks or firewood; the ox nods, a paper lantern glows at night |
| `sail-boat@1` | 1×2 mover (water) | Flat-bottomed wooden boat with a ribbed cloth sail that sways; a mast lantern at night |

The 1980s city pack:

| Part | Size | What it does |
|---|---|---|
| `villa@1` | 2×2 | Red-brick row house of 2 or 3 floors, flat roof with a parapet and a round water tank, balconies with iron railings, an entrance canopy and lamp; windows light up after dark, snow on the roof. People live here |
| `corner-store@1` | 2×1 | Neighborhood store with sliding glass doors, a corrugated canopy, a blank sign and crates by the door; open 7:00 to 23:00, glows after dark while open, rolling shutter down while closed. People shop here |
| `phone-booth@1` | 1×1 | Glass phone booth in orange, blue or red, a phone on the back wall, a roof light at night |
| `utility-pole@1` | 1×1 | Concrete pole with a crossarm and insulators, an optional transformer and street light |
| `briquette-stack@1` | 1×1 | Coal briquettes stacked under a lean-to of planks, with a few spent ones beside it |
| `retro-car@1` | 1×1 mover | Boxy 1980s sedan (no brand) in five colors, chrome bumpers and square lights |
| `bathhouse@1` | 2×2 | Two-storey red-brick public bath with a tall round chimney, a water tank and a blank sign on the roof; windows glow after dark while it is open (5:00 to 21:00); three brick colors; snow on the roof |
| `apartment-block@1` | 3×2 | Concrete apartment block of three to five storeys with balconies, window bands that light after dark and in rain or fog, a colored stripe on each end, a stair tower and a water tank (no numbers); snow on the roof |
| `pojangmacha@1` | 1×1 | Orange tarp tent bar with a counter, a pot, a bare bulb and stools; open 17:00 to 3:00, when the bulb lights and the tarp glows after dark; snow on the roof |
| `playground@1` | 2×2 | Sand lot with a slide, a two-seat swing and a seesaw; three colors; snow on the sand |
| `delivery-bike@1` | 1×1 | Parked step-through motorbike with a red delivery box (no name); three colors; snow on the seat and box |
| `bottle-crates@1` | 1×1 | Plastic bottle crates in four piles, one to three high, bottle tops showing; snow on top |
| `three-wheeler@1` | 1×1 mover | Three-wheeled light truck carrying crates; three colors, lights at night |
| `retro-bus@1` | 1×2 mover | Boxy 1980s city bus with a colored band and a blank route board; the windows light up after dark |

The medieval village pack:

| Part | Size | What it does |
|---|---|---|
| `timber-house@1` | 2×2 | Timber-framed house of 1 or 2 floors, stone ground floor, jutting plaster upper floor, red tile, straw or slate roof and a chimney; windows light up after dark and in rain and fog, snow on the roof. People live here |
| `castle-tower@1` | 2×2 | Round stone tower with arrow slits, open battlements with a plain flag in one of three colors or a pointed slate roof; the flag flaps harder in rain and snow, and the slits glow at night |
| `windmill@1` | 3×2 | White plaster windmill on a stone base with four lattice sails in cream or red cloth that turn faster in wind and rain and slowly in fog; a lit window at night, snow on the cap |
| `market-stall@1` | 2×1 | Stall with a striped awning in three colors; open 7:00 to 19:00 with goods out, covered while closed. People shop here |
| `well@1` | 1×1 | Stone well with a small shingle roof, a crank, a rope and a bucket, snow on the roof |
| `hay-cart@1` | 1×2 | Two-wheeled cart piled with hay, darker in rain and a little browner in autumn |
| `blacksmith@1` | 2×1 | Stone forge under a lean-to roof (slate or tile) with a chimney, glowing coals that flicker all day and brighter at night, an anvil, a water trough and a tool rack; snow on the roof |
| `chapel@1` | 2×2 | Small stone chapel with a bell tower and spire; the windows glow after dark and in rain or fog, and the bell swings at 6, 12 and 18 o'clock; two stone colors, snow on the roofs |
| `gatehouse@1` | 2×1 | Two stone towers over an arch, with battlements; the wooden portcullis is raised by day and comes down at dusk, and torches burn at night |
| `bread-oven@1` | 1×1 | Clay bread oven under a shingle roof with firewood and a peel; the fire is bright from 4:00 to 10:00 while the bread bakes and low the rest of the day |
| `beehives@1` | 1×1 | Three straw skeps on a bench under a thatched shelter among flowers; the flowers brown in autumn and the skeps are hooded in winter |
| `vegetable-garden@1` | 2×1 | Fenced garden with cabbages, leeks, bean poles and a scarecrow; small plants in spring, yellow leaves and pumpkins in autumn, bare beds under snow in winter |
| `dragon@1` | 2×3 | Small flying dragon (an air mover) that flaps its bat wings and sways its tail and head; its eyes, mouth and chest ember glow at dusk and at night |
| `horse-cart@1` | 1×2 mover | Horse pulling a four-wheeled wagon, open with sacks and barrels or under a canvas cover; the head bobs, a lantern at night |
| `cog-ship@1` | 1×2 mover (water) | Round-hulled cog with fore and aft castles and a square sail that swells; plain, striped or patched sail |

The seaside town pack:

| Part | Size | What it does |
|---|---|---|
| `lighthouse@1` | 2×2 | Striped lighthouse (red, black or blue) with a gallery and a glass lantern; after dark and in fog or rain the lamp glows and two beams sweep around, snow on the gallery |
| `fish-market@1` | 2×2 | Open market hall with ice tables of fish, crabs and squid, open 5:00 to 14:00, blue tarps while closed and bulbs after dark. People shop here |
| `beach-hut@1` | 1×1 | Small hut on stilts in four colors with a round window that glows at night. People live here |
| `net-rack@1` | 2×1 | Drying rack with a row of squid or a net that sways in the wind; the squid come in when it rains or snows |
| `fishing-boat@1` | 1×2 mover | Small squid boat with a wheelhouse, a mast with pennants and a string of lamp bulbs that glow at night and in fog; sails the water |
| `tetrapods@1` | 2×2 at the shore | Concrete sea wall with a walkway and a low rail on the back row, and a heap of four-legged tetrapods tumbled into the water in front, three layers deep; white spray leaps between them in rain, snow on the walkway |
| `seafood-restaurant@1` | 2×1 | Low raw fish restaurant with a corrugated roof, wide windows, a blank striped sign band and a row of lit fish tanks out front, with red tubs and foam boxes by the door; windows and tanks glow after dark and in rain or fog. Three roof colors, no text |
| `gear-pile@1` | 1×1 | A heap of nets with orange floats, a coiled rope, a tower of red rubber tubs, foam fish boxes, a folded tarp under a tyre and two traps; three net colors |
| `gull-post@1` | 1×1 | Three mooring posts tied with a sagging rope and a gull on each; now and then a gull stretches its wings and flaps, and at night and in rain or snow they sit still |
| `beach-parasol@1` | 1×1 | Striped beach parasol over two sun loungers, a towel and a cool box on the sand; furled round its pole in winter with snow on the loungers. Three stripe colors |
| `lifeguard-tower@1` | 1×1 | Tall white lookout on four legs with a ladder, a seat under a red roof and a life ring; its flag streams in the wind and shows green on clear days, yellow when cloudy and red in rain, fog or snow |
| `car-ferry@1` | 1×2 mover (water) | Small car ferry with two cars on deck and a bridge to one side; lit windows and navigation lights at night |
| `seaplane@1` | 2×2 mover (air) | High-wing seaplane on two floats with a spinning propeller; wingtip lights and a blinking beacon |

The near-future city pack:

| Part | Size | What it does |
|---|---|---|
| `glass-tower@1` | 2×2 | Glass tower of 3 to 8 floors in three tints with lit floors at night, a canopy, a roof garden, solar panels and a blinking beacon. People live here |
| `shuttle@1` | 1×1 mover | Small driverless shuttle (no brand) in four colors with light strips and a turning sensor on the roof; drives the roads |
| `charger@1` | 1×1 | EV charger under a small canopy with a cable; its ring of light breathes after dark |
| `drone-pad@1` | 1×1 | Pad with a delivery drone that lifts off, hovers and lands every 20 seconds; it stays down in rain or fog |
| `smart-kiosk@1` | 2×1 | Unstaffed shop with a lit glass front, a screen and a colored sign band. People shop here |
| `vertical-farm@1` | 2×2 | Open tower of 4 to 6 growing floors with planter rows and solar panels; its grow lights glow violet after dark and in rain or fog |
| `wind-turbine@1` | 1×1 | Small wind turbine whose blades turn all the time, faster in rain and snow, slower in fog; a red light blinks on top after dark |
| `parcel-locker@1` | 2×1 | Bank of parcel lockers with a blank screen and a light strip under a solar canopy, three accent colors; no numbers or text |
| `robot-sweeper@1` | 1×1 | Round sweeping robot that goes round its patch and parks on its pad in rain and snow; its eyes glow after dark |
| `scooter-dock@1` | 1×1 | Docking rail with 1 to 4 shared e-scooters and status lights, three colors |
| `pocket-park@1` | 2×2 | Small green square with a lawn, a pool with a bubbling jet, planters, a bench under a pergola and four light posts |
| `air-taxi@1` | 2×2 mover (air) | Two-seat air taxi with four ducted rotors that spin and a glowing light strip |
| `cargo-pod@1` | 1×1 mover | Driverless delivery pod on four small wheels with a glowing front bar and sensor dome |

The railway pack (it also holds everyday parts from Today's town):

| Part | Size | What it does |
|---|---|---|
| `train@1` | mover (rail) | Electric commuter train of two to four silver cars with a colored stripe, a cab at each end and a pantograph; windows and lamps light up after dark and in rain or fog |
| `diesel-train@1` | mover (rail) | Boxy diesel locomotive pulling one to three coaches with a cream window band, four colors; its stack puffs smoke while it runs |
| `rail-station@1` | 2×6 | Island platform with a canopy, benches, a blank sign, a ticket hut and a ramp; trains stop beside it and people sit on the benches; lamps after dark, snow on the canopy |
| `halt-platform@1` | 1×4 | Small halt: a low platform beside the track with a yellow edge strip, a glass shelter and bench, two lamps and a blank name board; trains stop beside it; snow on the shelter roof |
| `buffer-stop@1` | 1×1 | Buffer stop at the end of a siding: a red and white beam on steel posts with two buffers and a red lamp that glows at night and in fog; snow on the beam |
| `noise-barrier@1` | 1×1 | Noise barrier cell with a concrete base and clear or gray panels; joins the barriers next to it in straight runs, corners, T and cross; snow on the top |
| `bike-rack@1` | 2×1 | Covered bike rack with two to six bikes in different colors; snow on the roof |
| `container-stack@1` | 2×1 | One or two plain freight containers on timber blocks, in varied colors (no names or numbers); snow on top |
| `freight-shed@1` | 2×2 | Corrugated freight shed with a gable roof, two roll-up doors, lamps over them and a loading dock; three colors; snow on the roof |
| `container-truck@1` | 1×2 mover | Tractor unit with one plain ribbed container, in four colors; lights at night |

The steam railway pack (it also holds country parts such as timber houses, pines, a well, a hay cart and fences):

| Part | Size | What it does |
|---|---|---|
| `steam-train@1` | mover (rail) | Small branch-line tank engine with a coal tender and one to three wooden coaches; smoke puffs from the chimney while it runs; headlamp and coach windows light after dark |
| `old-station@1` | 3×6 | Wooden country station with a plank platform, an awning on carved brackets, a bench, lamps, a luggage cart and a blank name board; trains stop beside it |
| `water-tower@1` | 2×2 | Round wooden tank on braced timber legs with a cone roof, a ladder and a folded spout; drips in rain, snow on the roof |
| `signal-box@1` | 2×2 | Brick and timber signal box with a band of windows that glow warm after dark and in fog, a hipped roof with a stove pipe and an outside stair; three colors; snow on the roof |
| `semaphore@1` | 1×1 | Post signal with a ladder and an arm that lies flat for stop or rises for clear; its lamp shows red or green after dark and in fog; snow on the arm |
| `oil-lamp@1` | 1×1 | Lantern on a post that glows after dark and in fog; snow on its cap |
| `platform-cart@1` | 1×1 | Station barrow loaded with trunks, milk churns or sacks; snow on the load |
| `coal-stage@1` | 2×1 | Timber bin heaped with coal, a hand crane with its bucket, a wheelbarrow and a shovel; snow on the heap |
| `goods-shed@1` | 2×2 | Board goods shed with a sliding door, a canopy lamp that lights after dark and a loading bank with crates; three colors; snow on the roof |
| `biplane@1` | 2×2 mover (air) | Early biplane with fabric wings and a wooden propeller that spins; no lights or markings |
| `paddle-steamer@1` | 1×2 mover (water) | River paddle steamer whose stern wheel turns and whose funnel puffs smoke; lit windows at night |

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

The rules a part must follow are in [`docs/part-contract.md`](docs/part-contract.md), and how big things should be is in [`docs/size-chart.md`](docs/size-chart.md). To make a new part, start from [`templates/`](templates/README.md) and [the style guide](docs/part-style.md), or give [the AI brief](docs/ai-brief.md) to another AI.

## Folders

```
index.html            the page
start-windows.bat     double-click on Windows to start a local server and open the engine (0.27)
desktop/              the engine as a desktop app (Electron): main.js, lib.js, a Windows starter (0.67)
CHANGELOG.md          what changed in each version
app/                  the control panel (uses the engine's public API), part picker and UI text
engine/core/          engine, signal bus, random numbers, scene format, repeated parts drawn together,
                      still pieces drawn together (merge.js) and the set format (set.js)
engine/video/         video scripts, recorder, GIF and WebM writers, share links
engine/ground/        grid, hills, seasonal ground colors, road cells
engine/roads/         road network (crossings, edges, lanes), road markings and road and rail plans
engine/systems/       clock, season, weather, sky and light, traffic lights, movers
engine/validator/     part validator
engine/palette/       shared colors and materials
parts/<name@ver>/     parts
packs/                part packs by era and style (today, joseon, eighties)
sets/                 architecture sets: parts and roads laid out together (hanok-yard, bus-corner, market-square, alley-1980s, future-block, farmstead, fishing-quay, station-square, shop-street, village-entrance, halt-corner, steam-yard, apartment-corner, green-corner, town-corner, beach-front, village-green)
scenes/               example scenes (demo, small-town, island, harbor, joseon-village, city-1980s, railway-town, steam-valley, world-square, ...)
docs/                 usage guide, try-it list, part contract, style guide and AI brief
templates/            parts made to be copied: house, car, person, tree, joining wall, boat
prompts/              the part request and the video script request to give an AI
tools/                part checker, set checker, part freezer, a profiler (profile.mjs), a timer for big grounds,
                      set-version.mjs (changes the version everywhere at once)
                      and serve.py (the launcher's server)
test/                 tests (npm test, Node 18+)
vendor/               Three.js 0.170.0 (MIT)
```

## Tests

```
npm test
```

Checks every part with the validator, makes sure frozen parts are unchanged, opens every example scene without a
browser and runs it, and tests each feature: roads and rails, terrain, traffic, boats and planes, people, the fixed
time step and replays, video and share links, big grounds, packs and parts made in the page, editing with undo,
painting, sets, and the speed work (drawing copies together, leaving out what cannot be seen, resting when nothing
moves). What each version added to the tests is in [CHANGELOG.md](CHANGELOG.md).

## Roadmap

What each version added is in [CHANGELOG.md](CHANGELOG.md). So far: terrain, boats and planes, smooth traffic,
people with a day of their own, video and sharing, part packs by era (today, Joseon, 1980s, medieval, seaside,
near-future, railway and steam railway), editing with undo, copy and paste, rows and joining walls, seventeen
architecture sets, and steady speed work. 0.41 was a full check of the engine: a much lighter ground, no new
pictures while nothing moves, faster road and hill edits, materials freed when parts go, the version kept in one
place and a smaller engine file. 0.42 filled the Joseon village pack with six more parts and added a village
entrance set. 0.43 did the same for the railway pack and added a small halt set. 0.44 did
the same for the steam railway pack and added a steam yard set. 0.45 did the same for the 1980s city
pack and added an apartment corner set. 0.46 did the same for the near-future city pack and added a green
corner set. 0.47 did the same for the today's town pack and added a town corner set. 0.48 did the same for the seaside town pack and added a beach front set. 0.49 did the same for the medieval village pack, with a small flying dragon, and added a village green set. 0.50 gave every pack movers of its own time: cars, planes and boats, from an ox cart to an air taxi. 0.51 was a second check, made for adding parts from here on: one test looks over every pack and set, nothing is cut or left out without a word, a part the network missed is read again, released parts load about four times faster, and picker pictures free their shapes. 0.52 began the wider themes with ten kinds of tree, from ginkgo and cherry to bamboo and palm, each turning with the seasons. 0.53 put people to work: ten jobs, from police officers and doctors to mail carriers and farmers, with a police box and a clinic, each worker going to work in their own hours. 0.54 brought people of the world: ten traditional dresses, from hanbok and kimono to kilt and tracht, worn with any skin and hair, in a new pack and a world square scene. 0.55 fixed what came up in real use: the pack row now moves with a mouse, a rail drawn next to another joins it, corners and the ends of double track are round, and videos no longer flicker or judder. 0.56 built a city hall square: a city hall and a library where clerks work, a clock tower, a fountain, a notice board, flower planters and a sculpture, in a new pack and example; and cars at the dead end of a road now turn round in a smooth loop. 0.57 built an airport: a runway, a terminal where pilots work, a control tower, a hangar where ground crew work, a windsock, boarding stairs and baggage tugs, in a new pack and example; and airliners now land on a runway, roll to a stop, wait and take off again. 0.58 built an army base: barracks, a guard post, a watchtower, a field tent, sandbags, supply crates and an obstacle course where soldiers work, with army trucks, a scout car and tanks, in a new pack and example; and army vehicles now drive in convoys that keep together and take the same turns. 0.59 built tunnels and bridges: a road over water gets a short bridge on piers or a long bridge with towers and cables that boats pass under, a road through a hill goes into a tunnel, with a tanker truck, a car carrier, a motorcycle, a camper van, guardrails, traffic cones, road signs and highway lamps in a new pack and example. 0.60 built a landmark park: look-alikes of famous landmarks with no logos or lettering, from an iron lattice tower and a torch statue to a leaning tower, a pyramid, an old arena, a sail-roof hall, a palace gate, a city tower and a stone circle, with tour guides who work beside them; people now walk to landmarks on dry days to look at them, in a new pack and example. 0.61, the last of the wider themes, built a fantasy glade: a wizard tower, stone portals, crystals, a mushroom house, a floating island, a fairy ring, a lantern-hung elder tree, a potion stall and glowing carved stones, with wizards and a griffin; people who walk into a portal now come out of another one, in a new pack and example. 0.62 was a third check: long vehicles no longer get stuck on short dead ends, every part's manifest is also in one file, packs have more room, and old scenes get their road gaps joined when they load. 0.63 began the big land: the ground is drawn in squares of 64 x 64 cells, and only the squares the camera sees are drawn; on a ground of more than 16 squares only those are built, so a far corner costs no memory until you look at it. 0.64 draws far things simpler: a far hilly square from every 2nd, 4th or 8th corner, thin road lines and rails left out where they would be under a pixel, and a far part from a rough copy. 0.65 draws a kind together from 12 copies on a big ground, and writes scene files a tenth of the size by putting each run of like parts on one line. 0.66 opened grounds up to 2000 x 2000: people find their way near where they are, a big ground steps its cars and people zone by zone and draws only those near the camera, and a big land example has four towns joined by long roads. 0.67 made the engine a desktop app with its own window, which opens from its own files without a server or the internet. 0.68 checked big land: long runs and memory held; leaving it now takes a moment instead of two minutes, hills, water, mountains and roads change only what they reach, and people open where they were saved. 0.69 made it lighter for an ordinary laptop: far ground is drawn in blocks of 16 squares, tiny far cars and people are left out, still copies are not worked out again each picture, and a sharp screen that draws slowly uses fewer pixels only when that helps. 0.70 began people and connections with daily life: the clock counts days and shows the day of the week, workers step out for lunch and stop at a shop on the way home, and at the weekend there is no school, some jobs have the day off and people sleep in and go farther. 0.71 brought people together: family, workmates and friends wave when they pass, often stop to talk, and family members go out side by side and come home together. 0.72 brought people and places: people wait in line outside a full shop and go in when it is their turn, are served one at a time at a market stall's counter while the keeper is there, sit on benches with people they know, and chat side by side. 0.73 brought walking routes: people keep to pavements, cross at crosswalks when the light for the road they cross is red, walk over road bridges on a footway beside the traffic, and cross the railway at level crossings and stations, waiting while a crossing is closed. 0.74 brought riding: people going far take a bus, a train or a boat when that saves most of the walk and walk the rest, trains let people off and on at every station, a ferry calls at a pier where someone waits, people take trips on trains and ferries, and at an airport some fly away and come back. 0.75 brought weather and time: people without an umbrella hurry in the rain, those on the way to a bench or a sight think again, snow and fog slow everyone, in winter people are home an hour sooner, and each season has its own outings, with flowers in spring and shopping in winter. 0.76 added small events: delivery trucks go round the shops dropping goods off, a house now and then catches fire and the fire engine comes with its lights flashing to put it out, and someone who falls ill is taken by ambulance to the clinic and later walks home. 0.77 checked it all together: the examples run a day in 12 minutes so people keep up with it, a person no longer waits at the curb for a vehicle that waits for them, people with no house walk out of town for the night, walks along a road keep to the kerb, and a small town has fewer fires and fewer people taken ill. 0.78 began sizes with a size chart: one cell is 2.5 m and a person 1.7 m, each kind of thing has a size range, and a tool measures every part against it; nothing changed size yet. 0.79 brought the 54 parts outside the chart inside it as new versions (name@2): vehicles are longer and taller, wheels stay round, packs and examples use the new versions, saved scenes open as before, and traffic copes with the longer vehicles at crossings and in convoys. 0.80 improved the tools used most: opening an example or a new ground over your own changes asks first and keeps them as the scene before, scenes save to files and under up to 8 names in the browser, roads keep going from where the last one ended, water, hills and erasing paint as you drag, R turns, Delete removes and Esc stops, and a box picks several parts to move, copy or remove together, each as one undo step. 0.81 made the screen easier to use: on a touch screen the first tap shows where a part would go and a second tap on the same spot places it, touching the scene on a phone folds the panel, touch screens get a whole-view button, a finger hint and buttons of at least 44 px, on a computer the tools stay at the top of the panel, failure messages stay longer and count repeats, and a strip on the scene names the mode that is on, with an End button. 0.82 was the final check: undo and redo now give back the very same scene file, the usage guide covers everything from 0.70 on, and a short try-it list covers what only a phone or a computer can show. 0.83 fixed what a try on a real phone found: the question before a scene is replaced shows above the panel, the panel can go all the way down and does so while placing, and the mode strip is smaller. 0.84 made the part contract stronger, so a part from any AI comes out close to the parts here: a part says what it is with sizeAs, the checker warns about poor looks and says how to fix each problem, and there are templates to copy, a style guide and a brief to paste into another AI. 0.85 opened the buildings: a See inside button lifts the roofs, six buildings got rooms with furniture, and the people inside show in them. 0.86 filled the five smallest themes with nine parts each, gave seven themes a set, and joined every theme in a 64 x 48 theme city example. 0.87 brought festivals round the bandstand, friendships that grow, visits and birthday parties, and a card that shows who a person is with a button to follow them. 0.88 added a police car for lost children, a tow truck for broken-down buses, a moving truck, work for the theme jobs, bus lines with a hub to change at, lines that show who goes where, and short news notes.

Next, one version at a time (agreed on Dec 18, 2026). No new parts from here on: the work goes into big land, then
into how people live and move in the world, then into sizes and the page.

**Big land.** The goal is a 2000 x 2000 ground (four million cells). Since 0.66 a ground can be that big, and since 0.67 it can run as a desktop app.

1. **0.63, chunks:** the ground in chunks; only the chunks near the camera are drawn and kept in memory.
2. **0.64, level of detail:** parts far away are drawn with simpler shapes.
3. **0.65, many copies at once:** the same part drawn in one go (ten thousand trees at once), and smaller saved scenes.
4. **0.66, 2000 x 2000:** the big ground opens; vehicles and people run chunk by chunk; a big land example.
5. **0.67, desktop app:** the engine packaged as an app you install.

**Stable and fast.**

6. **0.68, big land check:** long runs, memory, saving and loading.
7. **0.69, speed:** smooth on an ordinary laptop.

**People and connections (no new parts).**

8. **0.70, daily life:** home, work, shops and home again, with weekends.
9. **0.71, people together:** greeting, stopping to talk, walking with family or friends.
10. **0.72, people and places:** queues at shops, sitting on benches, waiting at counters.
11. **0.73, walking routes:** pavements and crossings that keep to the lights, walking on over bridges and through stations.
12. **0.74, riding:** getting on and off buses, trains, boats and planes at stops and stations to reach a place.
13. **0.75, weather and time:** umbrellas in the rain, home at night, seasonal events.
14. **0.76, small events:** a fire brings a fire engine, a sick person an ambulance, and deliveries go round.
15. **0.77, alive check:** 0.70 to 0.76 together in one scene, tuned.

**Sizes, features, UI/UX.**

16. **0.78, a size chart:** cell, person height, vehicle length and storey height.
17. **0.79, sizes redone:** parts brought to the chart as new versions (name@2), so saved scenes open as before.
18. **0.80, features:** your scene kept before it is replaced, files and named saves, roads in one go, painting by dragging, keys, and picking several parts.
19. **0.81, UI/UX:** tap twice to place on touch screens, the panel folds on phones, a whole-view button and finger hint, 44 px buttons for fingers, tools kept at the top on a computer, clearer toasts, and a mode strip with an End button.
20. **0.82, final check:** undo exact down to the file, the usage guide for 0.70 to 0.81, and a try-it list for phone and computer.
21. **0.83, phone fixes:** the question above the panel, Lower the panel all the way, lowered while placing, a smaller mode strip, and a handle that says what it does.
22. **0.84, a stronger part contract:** sizeAs, quality warnings, a fix for every failure, six templates, a style guide and a brief for other AIs.
23. **0.85, inside the buildings:** a See inside button that lifts the roofs, six buildings with rooms, people seen in their rooms, and rooms in the part contract.
24. **0.86, bigger themes:** nine more parts for each of the five smallest themes, a set for each theme that had none, and a 64 x 48 theme city example.
25. **0.87, festivals and friends:** festival evenings at the bandstand, friends made on the way, visits and birthdays, and a person card with Follow.
26. **0.88, happenings and lines:** a lost child, a broken-down bus, a moving truck, theme jobs, bus lines, who goes where, and news notes.
27. **0.89, lighter drawing:** still parts joined per area, fewer small shadows, a speed box, shadow steps on slow screens, an example's parts in one file, and a big ground that keeps far less in memory.
28. **0.90, bigger examples:** five theme examples and the small town at 64 x 48, the theme city at 128 x 96, and a new 192 x 128 big city, all on bus lines.
29. **0.91, phone fixes:** the clock row's buttons each on their own line, and no part list under Ground and examples.
30. **0.92, computer panel and camera:** the tools get the panel, a wider panel, a straight wheel zoom, a softer edge, a view that stops when you let go, and zoom limits that slow down.
31. **0.93, no pack description:** the line that described the chosen pack is gone from the part box, nothing spills out of the part box on a short panel, no sideways scrollbar under the panel, and One / In a row on one line each.
32. **0.94, whole Look hint:** with Look the hint under the tools shows whole on a computer, on as many lines as it needs, without a scrollbar of its own.

**Later:** more details that read their surroundings (yards, steps on height changes), people you design and save,
MP4 video, and signed installers to download.

Deliberately left out: an economy, a physics engine, gridless building, a race for photorealism, endless worlds,
token-gated data or platform-bound sharing, and unlocks or scores switched on by default.

## License

MIT. Three.js in `vendor/` is under its own MIT license (`vendor/THREE-LICENSE`).
