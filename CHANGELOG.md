# Changelog

## 0.95.1 — the Windows app opens its first page

The first build of the Windows app (v0.95.0) was made, but the check that opens it once stopped at the first page:
the app's log said `load failed -9 ERR_UNEXPECTED diorama://app/index.html`, so no draft release was made.

- **The app reads its own files from the disk:** the app answered its own address by fetching each file through
  Chrome's network, and the request blocker that keeps the app off the internet refused those fetches too. The files
  are now read straight from the disk (`readAppFile` in `desktop/lib.js`). The blocker is unchanged: the page still
  reaches nothing but the app's own files. This was there since 0.67, so `npm start` from the code was likely stopped
  the same way.
- **The build check fails fast:** when the first page cannot open, `--smoke-test` ends at once with the reason,
  instead of waiting three minutes.
- **Tests:** the app's files are read with the right type and length, anything outside them is not found, and
  nothing is fetched through the network.

## 0.95.0 — Windows app

The engine as an app to install on Windows, built by GitHub Actions only after every test passes, and a clean-up of
old things in the repository. Nothing in the engine or the page changes.

- **App icon:** a small square of ground with a house and two trees, in `desktop/build/` (PNG for the window, ICO from
  16 to 256 px for Windows). `tools/make-icon.py` draws it again.
- **Windows installer and portable app:** `npm run dist` in `desktop/` makes `Diorama-Engine-Setup-<version>.exe`
  (asks where to install, adds Start menu and desktop shortcuts, Korean on a Korean Windows) and
  `Diorama-Engine-<version>-portable.exe`. Saved scenes stay when the app is removed. The macOS and Linux settings
  are gone; the app is made for Windows. `desktop/package-lock.json` pins Electron 45.8.2 and electron-builder 26.18.0.
- **GitHub Actions:** `.github/workflows/tests.yml` runs every test on each push to main and on pull requests.
  `.github/workflows/windows-app.yml` runs on a tag such as `v0.95.0`: the tests first, then a check that every
  version (and the tag) agrees, then the build on Windows, then the built app opened once, then a **draft** release
  with both files, their SHA-256 sums and this version's changelog. A draft is seen by nobody until it is published by
  hand. Run by hand, the workflow builds and checks the app without a release. `tools/release.mjs` does the version
  check and the release notes.
- **The built app is opened once:** `--smoke-test=<folder>` opens the app with a fresh profile and software WebGL,
  waits for the page to say it is ready, and saves a picture and the result; the build fails when the engine does not
  come up. `npm run smoke` does the same from the code.
- **Help when the view stops:** when the engine view closes on its own the app says so and offers to open it again
  (after three times within a minute it asks to restart the app instead); when it stops answering the app asks
  whether to wait or open it again, and the question goes away if it answers. A log, `main.log` in the app's log
  folder, keeps what happened, with page errors; it starts a new file past 1 MB and keeps one old one.
- **Help menu:** the menu bar now shows **View** (full screen, developer tools) and **Help** (the version with the
  Electron and Chrome versions, the log folder, the GitHub page), in Korean or English like the computer.
- **Tests in folders:** the 91 test files sit in folders by what they check: `core/`, `desktop/`, `editing/`,
  `parts/`, `people/`, `speed/`, `world/`. `npm test` runs `test/**/*.test.mjs`, so Node 22 or newer is needed for
  the tests.
- **Part check results out of git:** the `report.json` files that `tools/check-part.mjs` writes were kept for 191 of
  327 parts, some of them old. They are no longer kept in the repository; run the check to make one.
- **README:** a new section on getting the Windows app, with what to press when Windows warns about an unsigned app.
  The running history of every version in the roadmap is gone (it is all here); the numbered list stays.
- **Launchers:** `start-windows.bat` and `desktop/start-desktop-windows.bat` say they are for trying the code, and
  point to the Releases page.
- **What is kept for old scenes:** `docs/old-scenes.md` lists what the engine keeps so that older scenes still open
  (every scene format, the 0.4 save key, joining old road gaps, every older part version, the tables for parts made
  before `does`, `jobs` and `sizeAs`, and the old example scenes as test scenes). `test/core/old-scenes.test.mjs`
  checks them in one place.
- **Try-it list:** `docs/try-it.md` has a section for the Windows app.

## 0.94.0 — whole Look hint

From a try of 0.93 on a computer: with **Look**, the hint under the tools ("Drag to turn the view, and pinch or
scroll to zoom. Pick a tool above to change the world.") showed only its first line, with a small scrollbar of its
own.

- **The Look hint shows whole:** on a computer the tool's box shared the height left under the tools with Season and
  weather, Ground and examples and the rest, so the box shrank and the hint was cut to one line. With Look the box
  now keeps the hint's full height, on as many lines as it needs and without a scrollbar of its own; only the
  sections under it scroll. A phone already showed the hint whole and is unchanged.
- **Korean words stay whole in the hint:** the Korean hint breaks lines between words, not in the middle of one.
- **Phone check list:** `docs/try-it.md` and `docs/try-it.ko.md` have a short list for checking the panel on a phone
  after 0.92 to 0.94.

## 0.93.0 — no pack description

From a try of 0.92 on a computer: with Place, the long text that described the chosen pack (for Town today, every
part and every worker in it) was drawn over the part cards, and the One / In a row buttons sat on top of it. Two
smaller things from the same picture are fixed too.

- **No pack description:** the line under the part box no longer describes the chosen pack, set, Recent or My
  parts, on a computer or a phone. It shows only how many parts a search found, or how to start while My parts is
  empty, and is hidden otherwise. **+ Make a part with AI** stays. The packs keep their `about` text in `pack.json`;
  the page just does not show it.
- **Nothing spills out of the part box:** on a computer the part box could get shorter than the cards (150 px at
  least) and the place buttons, and what did not fit was drawn over the box under it. Now, when the panel is that
  short, the part box scrolls instead.
- **No sideways scrollbar at the bottom of the panel:** a section's turned arrow (the one beside Part check results
  and Scene file) stuck out about 2 px past the right edge, so the browser drew a sideways scrollbar under the
  panel. The arrow keeps 3 px from the edge now, and on a computer the parts of the panel that scroll never scroll
  sideways.
- **One and In a row on one line each:** the two place buttons keep their width and their words no longer break
  (In a row could split into two lines in Korean).

## 0.92.0 — computer panel and camera

From a try of 0.91 on a computer: the sections under the tools covered the tools, and the wheel zoom felt like it
went round in an arc instead of straight in.

- **Sections under the tools only with Look:** on a computer, Season and weather, Ground and examples, My scenes and
  Video show only while **Look** is on. With Place, Edit or any other tool they are out of the way (part check
  results and the scene file stay, folded). The panel carries the tool as `data-mode`. A phone keeps them as before.
- **The tool's box takes the panel:** on a computer the tool's own box is no longer held to 55% of the screen height.
  With Place the part cards grow to fill the panel (they were held to 296 px), and Edit's box gets the whole height.
- **A wider panel on a wide screen:** from 1200 px wide the panel is 440 px instead of 360 px, so four part cards fit
  on a line instead of three.
- **Two sections start folded:** on a computer Season and weather and Ground and examples start folded, even with
  Look. Opened or folded by hand, they stay that way, as every section already did. A phone keeps them open.
- **A straight wheel zoom:** the plain wheel zooms along the line to the point in the middle of the view, eased over
  a few frames like the zoom buttons, and the camera keeps its direction. The arc came from zoom toward the pointer:
  OrbitControls moved the camera along the pointer's ray and then looked for a new point to turn around, and when
  the view was low (under 20 degrees above the ground) it turned the camera back to the old point instead.
  **Ctrl+wheel** (and a touchpad pinch, which the browser sends as Ctrl+wheel) still zooms toward the pointer, and so
  do the middle button and two fingers on a touch screen. A wheel notch zooms as far as before. A touchpad's sideways
  swipe still turns the view.
- **A softer edge:** the point the view turns around is eased back over the ground (most of the way in about a
  quarter of a second) instead of snapped back every frame, so a drag or a zoom near the edge no longer jerks
  sideways. It may go a little past the edge while it comes back (a twelfth of the ground, at least two cells), never
  farther. `keepViewOnGround()` with no time still puts it back at once.
- **A view that stops when you let go:** turning is a little slower (`CAMERA_FEEL.rotate` 0.75 to 0.6, the sideways
  swipe likewise), and what is left of a drag fades in under half the frames (`damping` 0.12 to 0.25, about a quarter
  of a second at 60 pictures a second; light mode doubles it, as before). A drag still turns the view as far.
- **Zoom limits that slow down:** the wheel and the zoom buttons slow down over the last stretch before the nearest
  and farthest distance (`CAMERA_FEEL.soft`, 0.6 in log steps, about 1.8 times the limit) and come to rest at it,
  instead of stopping dead. Ctrl+wheel, the middle button and a pinch still stop at the limit as before.
- The camera hint names Ctrl+wheel.

## 0.91.0 — phone fixes from 0.90

- **Clock row:** See inside, Festival and Who goes where each have a line of their own under the clock. On a phone
  they sat on the clock and ran off the right edge.
- **No list under Ground and examples:** the line that listed every kind of part in the scene is gone. On a phone a
  big example's list ran one letter to a line.

## 0.90.0 — bigger examples

- **Five theme examples grown to 64 x 48:** the airport, the army base, the fantasy glade, the world square and the city
  hall square keep their old scene in one corner. New roads ring it and run through new land with homes, work places,
  their theme's own parts, parks, bus stops, buses and people. Every road joins one network, and the buses run on a
  line or two.
- **The small town grown to 64 x 48:** new neighborhoods round the old town, five bus stops on two lines, and the
  police car, the tow truck and the moving truck, so the 0.88 happenings show there too.
- **The theme city grown to 128 x 96:** the old 64 x 48 city sits in the top left; the new land mixes every theme, with
  nine more bus stops and four bus lines.
- **A new example, the big city (192 x 128):** the theme city with a ring of new districts in the medieval, Joseon,
  near-future, seaside and 1980s styles round it, all on one road network with four bus lines.
- **More people and vehicles on a mid-sized ground:** a ground up to 400 x 400 now takes one vehicle per 250 cells and
  one person per 100, from 40 and 60 up to 100 and 160. The old examples' sizes keep 40 and 60.
- **Look-alikes from 12 copies on a wide ground:** from 128 x 64 cells, a kind that comes 12 times or more is drawn
  from look-alike copies, as on a big ground. On the theme city that saves about 350 draw calls.
- Measured on the whole view with nothing left out: the theme city has 642 parts, 98 movers, 1560 draw calls and 544
  shadow draw calls; the big city 1295 parts, 149 movers, 2144 and 739. Both are much more than the 64 x 48 theme city
  (830 and 336), so they are best opened on a computer or with light mode on a phone. People are about half of it.

## 0.89.0 — lighter drawing

- **Still parts joined per area:** parts that never move (or only change color with the season and weather) are
  joined, per 16 x 16 cell area and per material, into one mesh each (`engine/core/areas.js`). An edit, a repaint or
  a part that starts to move takes its piece out and the area is joined again. Not on a big ground, where the parts
  are drawn in batches already. `setAreas(false)` or `{ areas: false }` turns it off; `areasState()` says what is
  joined. Exact copies of a part are batched from two copies, as before.
- **Fewer shadows:** small low parts (no higher than 0.5 and on one or two cells: a bench, a planter, a sign) and
  people cast no shadow; they still receive them. `{ smallShadows: true }` and `{ peopleShadows: true }` keep them.
- Measured on the whole view without leaving anything out: the theme city went from 928 to 830 draw calls and from
  461 to 336 shadow draw calls, the small town from 400 to 368 and 154 to 123, the medieval village from 335 to 269
  and 136 to 93.
- **Speed box:** a **Speed** box beside **Light mode** shows pictures a second, the time of a picture, draw calls,
  triangles, memory (where the browser tells it), parts and the shadow step. `perfStats()` gives the same numbers.
- **Quality steps:** when pictures stay slower than 22 ms after the sharpness has come down as far as it goes, the
  engine draws shadows on a smaller map (step 1), then turns them off (step 2), and says so (`'quality'` on the bus;
  the page shows a note). `setQuality(0)` brings everything back; `{ autoQuality: false }` turns the steps off.
- **Parts in one file:** each example with 15 parts or more has `bundles/<name>.parts.json`, the code of every
  released part it uses, written by `tools/bundle-parts.mjs` (`--check` in the tests). Opening the example reads that
  one file instead of one file per part (the theme city: 1 read instead of 135). A part is taken from it only when its
  code matches `parts/manifests.json` exactly and then gets the same checks; anything else is read from its own file.
  `useBundle(bundle)` hands a bundle to the engine.
- **A big ground keeps less:** a ground over 400 x 400 cells works out each cell's color jitter from the cell's number
  instead of keeping it, keeps its colors in bytes instead of floats, and keeps the water distance only near water.
  The big land example went from about 380 MB to about 133 MB of arrays, and its color texture from 64 MB to 16 MB.
  The jitter pattern there is a new one; small grounds look exactly as before.

## 0.88.0 — happenings in town, bus lines and who goes where

- **A child sits on the seat:** seats are set at a grown-up's hips, so a sitting child sank into a bench. A sitting
  child is now raised by the difference (`CHILD_SEAT`, 0.11), on benches and in the rooms of the inside view.
- **Three new vehicles** in the today pack: `police-car@1` (`emergency: 'police'`), `tow-truck@1`
  (`emergency: 'tow'`) and `moving-truck@1`. The part contract now takes `emergency: 'police'` and `'tow'` too.
- **A lost child:** with a police car in the scene, now and then in the day a child out walking gets lost and stands
  looking about. The police car drives to them, takes them in and brings them home, where they walk in at the door.
  With nobody coming in five minutes they find their own way.
- **A bus breaks down:** with a tow truck in the scene, now and then a bus breaks down in the middle of a road, pulls
  over half onto the kerb (traffic passes it) and lets its riders off. The tow truck stops in front of it, hooks it
  up, tows it along the way it drives to the nearest gas station and leaves it there mended. With no garage it is
  mended on the spot; with no tow truck coming in five minutes it starts again by itself.
- **The moving truck:** from 9:00 to 17:00 it goes from house to house and stands in front of each for a while with
  its roller door up, the ramp down and boxes beside it.
- **Theme jobs:** a plane waiting on the runway waits up to a minute for the fuel truck, which drives up beside it
  (or to the terminal where no road comes near) and fills it. On weekdays at 9:00 and 15:00 the soldiers at work march
  in file behind the first of them to the farthest army place and halt there for the half hour. Knights walk their
  rounds in the day between the castle tower, the gatehouse, the wall gate, the wizard tower and the other fantasy
  places. A gondola takes riders between piers like a ferry. A mail carrier starts at the post office, picks up the
  letters there and comes back every four postboxes.
- **Bus lines:** with three bus stops or more, the stops are joined into lines. More buses and stops make several
  lines that meet at the stop nearest the middle (the hub). A bus on a line drives from stop to stop along the shortest
  way; someone going far takes a bus whose line stops near where they are going, or changes at the hub. A bus that
  stands too long takes another road out for a while, so buses never wait on each other round a block. Scenes with
  fewer than three stops keep their buses as before. The person card shows the line someone is riding.
- **Who goes where:** a **Who goes where** button beside the clock draws arcs from each home to work (blue), school
  (green) and the shop the person goes to most (orange), and each bus line through its stops (purple). With a
  person's card open, that person's lines stand out.
- **News:** a fire, someone taken ill, a lost child and the child home again, a bus broken down and mended, a
  festival, a birthday party and a moving truck at a house each show a short note at the top of the page; a tap turns
  the view there. The theme city has two more bus stops, a second bus, a police car, a tow truck, a moving truck and a
  mail carrier.
- **Engine:** `happeningsState()`, `loseChild(id?)`, `breakDown(id?)`, `marchState()`, `busLines()`, `setRoutes(on)`,
  `routes`, `focusRoutes(id)`, `routesState()`, `notices()`, `lookAtCell(x, z)`; a `notice` event on the bus. Every new
  choice comes from hashes, so scenes without the new vehicles and with fewer than three bus stops run as before.

## 0.87.0 — festivals, friends and the person card

The first step of people events. Nothing here is saved: a reopened scene starts with the friends it always had.

- **Festival days:** a bandstand now holds festivals (`does: ['festival']`). On weekend evenings from 17:00 to 21:30,
  when it is dry, people out and about often walk over and stand in a ring round it, facing it and cheering now and
  then, until it ends or rain starts. A **Festival** button beside the clock shows where a bandstand stands and opens
  one now, until 22:00. A new signal, `festival`, is on while one is on.
- **Two new parts** for it, in the city hall square pack: `festival-stall@1` (shut on ordinary days; opens into a
  counter under a striped canopy with treats and paper lanterns) and `festival-lights@1` (two poles with a string of
  flags and twinkling bulbs). The theme city has three stalls and a string of lights by its park bandstand.
- **Friends are made:** two strangers who pass each other on foot three times (`FRIEND_AT`) become friends and stop to
  talk the first time; from then on they wave, talk and sit together like other friends.
- **Visits:** on a free evening from 17:30 to 21:00 a person now and then goes to see a friend at home (one visit a
  day), and shows in the friend's rooms with See inside.
- **Birthdays:** each person has a birthday, one day in every 28. That evening they go home, most friends who are
  free come over, and a bunch of balloons goes up over the house while the party lasts.
- **The person card:** in the Look tool a tap on a person shows their name, where they live, their work, their
  friends (new ones marked), family and workmates, how far off their birthday is, their day and what they are doing
  now. **Follow** keeps them in the middle of the view until you turn it yourself.
- **Engine:** `festivalState()`, `startFestival()`, `stopFestival()`, `socialState()`, `personInfo(id)` and
  `personAt(x, y)`. Every choice comes from hashes of the ids, never a person's own stream, so the recorded checks of
  every example stayed the same.

## 0.86.0 — bigger themes and a theme city

- **45 new parts for the five smallest themes,** nine each, all made from the templates and passing the part check
  with no warnings:
  - Airport: a fuel truck, an airport fire truck, an apron shuttle bus, a jet bridge, a radar tower, baggage carts,
    an apron floodlight, a taxiway sign and air cargo containers.
  - City hall square: a post office, a courthouse, a museum, a community centre, a bandstand, a pergola with
    benches, a drinking fountain, a public toilet and an information kiosk.
  - Fantasy: a tree house, a crooked cottage, glowing mushrooms, a giant egg nest, a wishing well, spirit lanterns,
    a crystal tree, an owl perch and a knight.
  - Army base: a mess hall, an armoury, a helipad, a searchlight, a camouflage net, a field kitchen, a boom barrier,
    a radio mast and an army medic.
  - World: an adobe house, a yurt, a stilt house, a tea house, a shrine gate, a spice stall, a cycle rickshaw, a camel
    and a gondola.
- **Seven new sets,** one for each theme that had none: Apron corner, Town square, Storybook glade, Base gate,
  Landmark plaza, World market and Roadside service area. Each goes down whole in every turn and comes off in one
  undo. Village green stays last in the list.
- **Theme city,** a new 64 x 48 example, the biggest after the big land: nine blocks on a grid of roads, one for each
  theme (airport, city hall square, army base, fantasy, landmarks, world, service area, a town of buildings you can
  see inside, and a lake with a gondola), with 178 parts and 37 movers, at dusk in autumn.
- The size table now checks 139 parts; the new parts say what they are with `sizeAs`.

## 0.85.0 — inside the buildings

- **See inside:** a button beside the clock (and the I key) lifts the roofs, and any upper floor, of buildings that
  have rooms, so their insides show from above. Press it again (**Roofs on**) to put them back. Only the picture
  changes: nothing is saved, and replays and scenes are the same either way.
- **Six buildings with rooms,** as new versions so saved scenes keep the old ones: `house-basic@3` (a bedroom and a
  kitchen), `shop-basic@2` (shelves of goods and a counter with a till), `school@3` (two classrooms with desks and
  blackboards), `city-hall@3` (a lobby with a counter, benches and two offices), `fire-station@2` (the engine in its
  bay, lockers, a pole and a crew table) and `clinic@3` (a waiting room, a reception desk and an examination room).
  The packs, sets and example scenes use them.
- **People inside:** someone who went into a building with rooms shows at one of its room spots while the insides
  are seen: on the bed or at the table at home, at a desk at school, behind the counter at the shop or the city hall.
- **The part contract:** a new signal, `inside`, and `meta.rooms`, the spots where people inside show (up to 24, each
  with a place, a pose and a direction). The validator and the merger try `inside` on and off. `template-house@1`, the
  AI brief, the contract and the style guide say how to make a building with an inside.
- **Every part has a size kind:** five buildings joined the size chart and the other 88 parts it had no row for
  (landmarks, fantasy, carts, props, structures) are now marked as left out on purpose, so the quality check no
  longer warns about any part here. A new part can say the same with `sizeAs: 'free'`.

## 0.84.0 — a stronger part contract

So that a part made by any AI, even a weak one, comes out close to the parts already here. No new parts.

- **What a part is:** `meta.sizeAs` names the size chart row a part is measured against (`car`, `tree`, `building`
  with `meta.floors`, and the rest), so new parts get the size check too, not only parts the engine knows by name.
- **Quality warnings:** a part that passes is measured once more, and the checker warns (without failing it) when it
  is the wrong size for its kind, covers too little of its cells, is one or two plain pieces, is one color, casts no
  shadow, is a home or shop that stays dark at night, or has a param that changes nothing. Of the 210 parts here, seven
  low props without shadows are the only ones warned about, apart from parts made before `sizeAs`.
- **How to fix:** a failed build now names all of its problems at once (each side it goes past and by how much, each
  floating piece with where it is and how far above what is under it), and every failed check and warning has a
  `fix:` line, in `tools/check-part.mjs`, in `report.json` and under a failed check in the page.
- **Templates:** `templates/` holds six parts made to be copied (a house, a car, a person, a tree, a joining wall and
  a boat). Each passes with no warnings, and its comments mark what to change.
- **Style guide:** `docs/part-style.md` and `docs/part-style.ko.md`: the look, sizes of doors and panes, detail in
  three layers, night lights, shadows, seasons, what to avoid and good parts to copy.
- **AI brief:** `docs/ai-brief.md` and `docs/ai-brief.ko.md`, one page to paste into another AI that cannot see this
  repository. `prompts/part-request.md`, which the page copies for **+ Make a part with AI**, is now the same text.
- **The contract** (`docs/part-contract.md` and its Korean version) now opens with Start here, Must and Should, then
  the reference, grouped: movers, people, more kinds of part, and how the engine draws a part.

## 0.83.0 — phone fixes

Fixes from trying the 0.82 try-it list on a real phone. No new parts.

- **The question shows above the panel:** before an example replaced your scene, the question sat under the panel on
  a phone and its buttons could not be reached, so another example could not be opened. It now shows above everything.
- **Lower the panel all the way:** a **Lower** button next to the handle takes the panel down to its handle row, so the
  examples and the scene are not covered. The handle then says **Open the controls**.
- **Lowered while placing:** on a phone, touching the scene while a part, road, hill, water, erasing, a move or a paste
  is being placed lowers the panel by itself, so the spot is not hidden. Open the controls brings it back.
- **A smaller mode strip:** on a phone the strip is one short line in smaller type; the full words are in its tooltip.
- **The handle says what it does:** Fold, Unfold or Open the controls, in both languages.
- `docs/try-it.md`, `docs/usage.md` and their Korean versions tell how to fold, unfold and lower the panel.

## 0.82.0 — final check

The final check after sizes, features and UI/UX. Nothing big came up; three small things were fixed. No new parts.

- **Undo gives back the same file:** undoing a move, a settings change or a move of several parts used to write each
  part's default settings into the scene file (a traffic light got `"height": 2.5`), and undoing a remove put the part
  back at the end of the list. The scene looked the same, but the file was not. Undo and redo now keep the settings
  exactly as they were written, an undone change takes away a setting it had added, and a part put back goes to its
  old place in the list. Replays record this too.
- **Usage guide:** `docs/usage.md` and `docs/usage.ko.md` have a new section on what came in 0.70 to 0.81: daily
  life, the size chart and `name@2`, the 0.80 tools and the 0.81 mouse and touch changes.
- **Try it yourself:** `docs/try-it.md` and `docs/try-it.ko.md` list what to try on a phone and on a computer, since
  the tests run without a screen.
- One unused text (`edit.paintNone`) was taken out of both languages.
- **The check itself:** every example saves and opens again the same, random edits in four examples undo and redo
  to the same file and all the way back to the start, long runs keep memory flat, English and Korean texts match,
  and no brand names were found. `test/v082.test.mjs` checks the undo fixes and the new guides.

## 0.81.0 — UI/UX

The last step of sizes, features and UI/UX before the final check: the screen made easier to use with a mouse and with fingers.

- On a touch screen, the first tap of placing shows where the part, set, row, copy, move or road end would go, green if it fits and red if not; a second tap on the same spot does it. A mouse places at once, as before.
- On a phone, touching the scene folds the panel down to the clock, the tools and the tool's own settings.
- Touch screens get a whole-view button on the scene and a one-time hint of what one and two fingers do.
- On touch screens, buttons, chips, the pack arrows, the language button and the camera buttons are at least 44 px.
- On a computer, the top of the panel (the clock, the tools and the tool's own settings) stays in place, and the sections under it scroll on their own.
- A toast that tells of a failure stays 4.5 s instead of 2.2 s and is drawn in red; the same toast again while it shows reads "(×2)".
- While roads are joined, a row waits for its end, several parts are picked, something is moved or pasted, or a touch waits for its second tap, a strip on the scene says so, with an End button.

## 0.80.0 — features

The third step of sizes, features and UI/UX: the tools used most, made easier.

- **Your own scene is kept:** opening an example, making a new ground, opening a file, pasting a scene or opening a
  saved one over a scene with your own changes asks first. If you go ahead, your scene is kept as "the scene before",
  and "Go back to the scene before" swaps them. A share link that opens over your saved scene keeps it the same way.
- **Files and named saves:** "Save to a file" downloads the scene as `name-YYYY-MM-DD.scene.json`, and "Open a file"
  opens one (or a replay). "My scenes" keeps up to 8 scenes under names in the browser; saving over a name or
  deleting one asks first.
- **Roads in one go:** after a road, rail or double rail is made, its end is the next one's start. Tap the same point
  again, press Esc or "Stop joining" to end.
- **Painting by dragging:** water, hills and erasing paint while the left button or one finger is held down, and every
  cell a fast drag crosses is painted; the whole drag is one undo step. In those tools the view turns with the right
  button or two fingers.
- **Keys:** R turns what is being placed or edited, Delete or Backspace removes what the edit tool has picked, Esc ends
  a line of roads and steps out of picking several.
- **Picking several:** in the edit tool, "Pick several" lets a box dragged over the screen, or taps, pick parts (Shift
  adds). They move, copy and paste (also Ctrl+C and Ctrl+V) or are removed together, each as one undo step; a move
  that does not fit for every part moves nothing, and a green or red outline shows where they would go.

## 0.79.0 — sizes redone

The second step of sizes, features and UI/UX: the 54 parts the size chart found outside it are brought inside it.

- **Resized parts as new versions:** each of the 54 has a `name@2` that is its `@1` stretched to the chart, the same
  pieces and colors. Most vehicles are about one and a half to two times as long as before, buses, lorries and trains
  are taller, a few buildings have floors a person fits in, and a few small street things (the postbox, for one) are
  smaller. Wheels, poles, domes and lamps stay round. `@1` is kept as it was and still frozen, so a saved scene opens
  and drives exactly as before.
- **Packs, sets and examples use the new versions:** every pack, set and example scene now places `name@2`, and the
  pins in them are updated. `docs/size-table.md` now lists no part outside the chart.
- **Driving with longer vehicles:** no vehicle starts inside a crossing; a vehicle waits behind one standing still past
  a crossing with room for its whole body, so its tail does not hold up the cross road; a vehicle that turned in
  ahead is braked for no harder than the brakes allow; in a ring of vehicles waiting on each other, the one that
  goes first is one held up at a crossing, never one behind another in its own lane; a convoy vehicle following a
  moving leader no longer waits for room it is making, except into a dead end. Army convoys keep together as before.
- **Boats:** a boat whose turn point lies at the very end of the water, closer than its bow can reach, turns there.
- **Examples:** a few vehicles in the army base, small town and tunnels and bridges examples start a little further
  apart, so the longer ones do not overlap.
- **Tests:** the positions recorded after 30 s in two examples are recorded again; a bus may now wait up to 40 s at
  a crossing (was 30 s) and road vehicles must cover 80 cells in a run (was 100); a small part far away may be drawn
  from its rough copy in the example start views, because some street things are smaller now. `test/v079.test.mjs`
  checks the chart, the versions, the packs and scenes, round wheels and the new driving rules.

## 0.78.0 — size chart

The first step of sizes, features and UI/UX: one size chart, so that parts made by different hands look right side by
side. No part changes yet.

- **A size chart:** one cell is 2.5 m and a grown person about 1.7 m (0.68 cells). The chart gives a range for each
  kind of thing: people, cars, vans, buses, lorries, trains, boats, aircraft, a floor of a building, trees, lamps,
  poles and a few street things. Big things are shortened, as on a model railway. It is in `engine/core/sizes.js`,
  with `docs/size-chart.md` and `docs/size-chart.ko.md`.
- **Measuring every part:** `node tools/size-chart.mjs` builds the newest version of every part and holds it against
  the chart; `--write` writes the whole list to `docs/size-table.md`. 113 parts are checked and 54 are outside the
  chart today: most vehicles are about half as long as they should be next to people, buses and lorries are too low,
  trains too low, and a few buildings have floors lower than a person needs. People and trees are inside.
- The part contract now says that a cell stands for 2.5 m and points to the chart.
- 0.79 brings the parts outside the chart in line as new versions (`name@2`), so saved scenes open as before.

## 0.77.0 — alive check

The last step of people and connections: 0.70 to 0.76 were run together in every example for a day or more, and
five things that did not feel alive were fixed. No new parts.

- **A slower clock:** the examples and new scenes now pass a day in 12 minutes (clock speed 120, was 300 to 1200).
  On the old fast clocks people walked all day and some were still out at 2 in the morning, delivery trucks barely
  got going, buses and trains were hardly ridden and someone taken ill waited most of a day. At 120 a town has
  deliveries, rides, talks and calls every day. A scene saved with its own speed keeps it.
- **No more standoffs at the curb:** a person and a vehicle could each wait for the other for a minute or more.
  After 10 seconds at the curb a person now walks past a vehicle standing still beside the crossing (one in a queue,
  or one holding for them), and after 20 past any that stands still. A moving vehicle still keeps them back.
- **Away for the night:** in a scene with no houses (the airport, the city hall square, the army base) people used to
  stand where they were all night, often several on one spot. They now walk off the nearest edge of the ground at
  night, as if home were out of town, and walk back in from there in the morning.
- **By the kerb:** where a house or shop stands right against a road there is no pavement, so a walk can run along
  the road. There people now keep to the kerb, out of the lanes, and vehicles pass them instead of crawling behind.
- **Fewer calls in a small town:** fires and people taken ill come as often as before in a town of 20 houses or
  40 people, and less often in a smaller one, down to a fifth. Ten people no longer see two or three taken ill each
  day.

## 0.76.0 — small events

The seventh step of people and connections: small things now happen in town. Two new parts, a fire engine and an
ambulance; everything else uses what was already there.

- **Deliveries:** trucks, three-wheelers, carts and cargo pods go round the shops between 7 and 19, stop beside
  each shop they can reach, drop goods off for a few seconds and drive on to the next. `deliveriesState()` and
  `shopDeliveries()` count the drops.
- **Fires:** between 8 and 21 on a running clock a house now and then catches fire, with flames and smoke. The
  people inside come out. The fire engine drives there with its lights flashing, sprays for a while until the fire
  is out, and goes back to the fire station. With no fire engine nearby in time, a fire burns out by itself.
- **Someone falls ill:** a person out walking now and then sits down ill. The ambulance picks them up and takes them
  to the clinic, where they stay a while and then walk home. With no clinic in reach the crew helps them up where
  they are.
- **On a call** both vehicles drive a little faster, take the shortest roads and go on red once the crossing is
  clear; other traffic drives as before.
- **Only with crews:** a scene with no fire engine has no fires, and one with no ambulance has nobody falling ill.
  Events are never saved; a reopened scene starts calm.
- **New parts:** `fire-engine@1` (1×2, red, ladder and lockers) in the today pack, and `ambulance@1` (1×2, white
  with a red band) in the today and future packs. Parts mark this with `emergency: 'fire'` or `'medical'`; the
  engine sets `userData.call` while one is on a call.
- **Examples:** the small town gets a fire engine by the fire station and an ambulance by the clinic; the
  near-future city gets an ambulance.
- **Counts:** `eventsState()`, `crewsState()`, `startFire(id)` and `takeIll(id)`; `peopleState()` gives each person
  `sick`, `care`, `ill`, `cared`, `recovered` and `evacuated`.

## 0.75.0 — weather and time

The sixth step of people and connections: rain, snow and fog, and the seasons, now change what people do. Summer
and clear weather are the measure, so they are exactly as before. No new parts.

- **Rain:** people without an umbrella hurry (a quarter faster); those with one walk as usual. Someone on the way
  to a bench, the water or a sight thinks again when it starts to rain, usually going home or to a shop, and
  people already on a bench leave as they already did from fishing and sights.
- **Snow and fog:** everyone walks slower, a fifth slower in snow and a tenth in fog.
- **Home at night by season:** in winter it gets dark sooner and people want to be home an hour earlier; in
  spring and autumn a little earlier. Nobody sits down on a bench after the season's dusk, starts fishing in the
  half hour before it or goes to a sight in the hour and a half before it, and on winter mornings benches and
  fishing start later.
- **Seasonal outings:** in spring people sit out and see sights more and come back from the shop with flowers more
  often, in autumn they go to see sights more, and in winter they shop and stay home more and sit out, fish and
  see sights less.
- **Counts:** `peopleState()` gives each person `hurry`, `replans` and `rainedOff`, and `day.back` follows the
  season.
- The medieval village (spring) now has two more people on benches at the start; this is noted in its test.

## 0.74.0 — riding

The fifth step of people and connections: people now ride buses, trains, boats and planes to get places, and
take trips on them. No new parts.

- **Far trips:** someone going far takes a bus, a train or a boat when the walk to the nearest stop and from the
  stop nearest where they are going is well under the whole walk. They walk to the stop, wait, get on, get off at
  the stop nearest where they are going (or, after a long ride, at one nearer to it than where they got on) and
  walk the rest of the way.
- **Stations:** station platforms (rail-station, halt-platform, old-station) have places to wait; every train that
  stops at a station lets its riders off and takes the people waiting there. A train that runs round a loop
  without a station lets riders who have been on a long while off beside the track when it stands still.
- **Piers:** fishing piers have places to wait and a landing on the water off their end. A ferry or steamer calls
  at the nearest pier where someone waits or a rider wants to get off, stops at its landing for a few seconds and
  goes on its way.
- **Trips:** where trains or ferries run, people now and then take one for a trip and come back.
- **Flying:** at an airport people now and then fly away: they wait outside the terminal, board a plane waiting on
  the runway, are away while it flies and come back with it at a later landing.
- **Who rides:** children do not ride, and nor does anyone walking out with family. Nobody rides forever.
- **Counts:** peopleState gives what each person is riding now, rides by kind and trips that went by a ride;
  placesState gives each place's kind of ride and a pier's landing; ridersState gives who is on each vehicle and
  how often a ferry has called.

## 0.73.0 — walking routes

The fourth step of people and connections: people now walk the way people do in a town, on pavements and across
at crosswalks, and on over bridges and through stations. No new parts.

- **Pavements:** the ground beside a road is pavement, and walking it costs less than open ground, so people keep
  to the pavements. The road away from a crosswalk costs a lot and the box in the middle of a crossing more, so
  people cross at crosswalks and seldom cut across the road.
- **Lights:** at a crosswalk with traffic lights people wait at the curb until the light for the road they cross is
  red, and look one step on at a corner. Once on the road they keep going in front of a vehicle that is waiting for
  them, and only stop for one passing across their way.
- **Bridges:** over a road bridge the outer row of the deck is a footway along the side wall, so people walk over
  the bridge beside the traffic, at the height of the deck. The bridges-and-tunnels example now has four people,
  a shop, two benches and a post box, so people cross its bridges.
- **Railways:** people cross the line at level crossings and at stations, where it costs little, and not over open
  track. They wait while a level crossing is closed, and walk across open platforms (rail-station, halt-platform).
- **Counts:** each person counts crosswalks, road away from a crosswalk, bridges, track crossings, time on the
  track, platforms and waits at the lights (peopleState), and `walkAt(x, z)` says what a cell is to a walker.
- In five older tests one walker, or a vehicle waiting for one, now ends elsewhere because people walk new ways;
  their recorded values are updated with a note.

## 0.72.0 — people and places

The third step of people and connections: people now use places the way people do, in turn and with company.

- **Lines at shops:** when the nearest shop is full, people often wait in a line of up to three outside its door
  instead of walking on to one much farther away. They stand a short step apart looking toward the door, move up
  as people come out, and the one at the front goes in when there is room. Anyone who waits too long, gets caught
  in the rain or is due home gives up and goes elsewhere. Nobody walks in past a line, and a shopkeeper on a break
  does not line up at their own shop.
- **Counters:** at a market stall people now stand at the counter in the open instead of disappearing into it. The
  keeper serves one at a time, first come first served, and the two take turns talking; the customer then walks
  off with a bag. With the keeper away (off shift) people wait a while and leave with nothing. A stall that nobody
  in the scene could keep works as self-service, as it did before.
- **Benches:** a bench where someone they know already sits counts as nearer, and one where only strangers sit as
  farther, so people sit with people they know and keep a free bench between themselves and strangers when they
  can. Two who know each other side by side on a bench, or one behind the other in a line, wave, turn a little
  toward each other and chat in turns; on a bench they get up at about the same time.
- **For people who read the code:** each shop place gets `spots.queue`; `benchPull` and `QUEUE_MOST` in people.js.
  The people list from the engine also gives each person's place in a line (`line`), who they are chatting with
  (`chat`), whether they are talking, and how many lines, purchases at a counter and give-ups they have had.
- One recorded check from 0.61 changed: in the landmark park the third person passes a bench where a stranger sits
  and walks to an empty one.

## 0.71.0 — people together

The second step of people and connections: people now know each other and meet as they go about their day.

- **Who knows whom:** people who share a home are family, up to four to a family (a house that everyone nearby
  counts as home holds several families), people who work at the same place are workmates, and about one pair in
  five are friends. All of it comes from the ids, so it is the same every time the scene opens.
- **Passing on foot:** when two who know each other pass, both wave. When neither is in a hurry (on the way to work
  or school, out for lunch or due home) and it is dry, they often stop, face each other and talk for a little while,
  taking turns, then walk on to where they were going. Friends stop most often, then workmates, then family.
  Nobody stops on a road, and the same two meet again only after a minute. Strangers pass as before.
- **Going out together:** now and then, when someone leaves home for a shop, a bench, a landmark, fishing, the bus
  or a portal, another of their family who is home and free comes along, more often with a child and at the weekend.
  They walk side by side at the slower one's pace, the one ahead waiting a moment when the other falls behind, and
  if they are still there together when one heads home, they go home together. Someone walking with a person who
  stops to talk waits and listens.
- **Gestures:** person parts are frozen, so the engine raises the free arm for a wave and moves a hand while someone
  speaks, on any person part that names its arms.
- **For people who read the code:** `knows(a, b, sizes)`, `familyOf` and `stepTogether(people, ctx)` in people.js.
  The people list from the engine also gives who each person is talking to (`talk`), walking with (`with`), whether
  they are waving, and how many meetings and talks they have had.
- One recorded check from 0.61 changed: in the medieval village the fourth person now stops to talk with a friend
  on the way home.

## 0.70.0 — daily life

The first step of people and connections: a day that goes home, work, shops and home again, and a weekend.

- **Days:** the clock now counts days, from day 0, a Monday; past midnight is the next day. Days 5 and 6 of each
  week are the weekend. The day of the week shows beside the clock, the weekend in color, and a tap moves to the
  next day. A scene saves its day only when it is not day 0, so the examples are unchanged.
- **Lunch:** once a working day, a worker at one workplace steps out at their own time between 11:45 and 13:00 to a
  shop, or a bench when it is dry, carries nothing back and goes back to work. Workers on rounds keep going.
- **On the way home:** in the hour and a half after a shift, a worker usually stops at a shop before going home.
- **The weekend:** no school; clerks, teachers and mail carriers have the day off, while shopkeepers, cooks,
  police, firefighters, doctors, nurses and the rest keep their hours. People who are not working sleep in by one
  to two hours, stay out half an hour later, choose benches, landmarks and fishing more and the bus less, and go a
  little farther: up to the fifth nearest place instead of the third.
- **Stays on a fast clock:** a stay at home, a shop, a bench, work or school was counted in seconds on the screen,
  so with the clock at 600 or 1200 times a person could stay home for hours of the day and the whole day went by in
  one or two trips. With the clock running, a stay now lasts its time of day (half an hour to an hour and a half at
  home, ten to twenty-five minutes in a shop), never longer than before. In a test, a person made 9 stops in the
  time they made 5 before. With the clock stopped, or slow, nothing changes. Walking still takes the same time on
  the screen, so on a very fast clock a long walk is still a big part of the day.
- **For people who read the code:** `dayOf(person, { day, weekend })` in people.js gives a person's day: when they
  get up and want to be home, their working hours, school and lunch. The people list from the engine carries it.

## 0.69.0 — speed

Made for an ordinary laptop: the big land seen whole now asks for far less work in each picture, and the examples
stay as they were.

- **Far ground in blocks:** on a ground of more than 64 squares, a far block of 4 x 4 squares that is small on the
  screen is drawn as one coarse shape instead of 16. It is cut from the same corner heights, so its edges meet the
  squares next to it, and a hill, water or a mountain that reaches it builds it again. Seeing big land whole, the
  ground went from about 1,000 drawn pieces to about 70; half the land from 478 to 41, a street view from 272 to 37.
  Grounds of up to 512 x 512 never join their squares.
- **Tiny far movers:** a car, boat or person far away that would be under one and a half pixels on the screen is
  not drawn, and its position is not worked out for the picture. A close view draws them as before.
- **Still copies:** a part drawn together with its like (from 0.65) no longer has its place worked out again for each
  picture; it is worked out when it is placed or the land under it changes.
- **Together:** seeing big land whole went from 1,916 drawn meshes to 218, and the measured work in each picture,
  away from the graphics card, from about 7.4 to 3.9 milliseconds.
- **Sharpness on a slow screen:** on a sharp screen (two or more pixels a point), when pictures take more than 22
  milliseconds for a few seconds, the engine draws a quarter fewer pixels a point and checks again. A step that does
  not bring pictures faster is taken back, and it is not tried again in that scene. A new scene and leaving light mode
  start at full sharpness. Light mode (0.29) still turns on by itself under 25 pictures a second.

## 0.68.0 — the big land check

The first step of making big land stable: long runs, memory, saving and loading, checked on the big land example.

- **What held:** eight game days at speed 1200 and thirty minutes at speed 120 kept the same memory and the same speed,
  with no vehicle stuck and no broken value. Moving the camera over the whole land and opening it four times in a row
  used no more memory, and leaving it frees what it held. Its save is about half a megabyte.
- **Leaving big land:** opening another scene, or the same one again, took more than two minutes, because taking away
  each of the 9,418 parts read all four million cells. A part now clears only its own cells: leaving big land takes
  about 0.3 seconds.
- **Land edits:** a hill, painted water or a mountain on big land froze the page for 3.5 to 4.4 seconds, as every
  corner height and every cell color was worked out again. Now only the corners and cells the change reaches are
  (a hill's reach, a mountain's peaks, 6 cells around painted water; a new sea still does everything): about 0.2 to
  0.5 seconds. Painted water's pull on the land is worked out only near the water.
- **Roads:** laying or cutting a road on big land took about a second; only the cells whose kind changed are
  repainted now, about 0.2 seconds.
- **Reopening:** people who were saved at a counter, in a doorway or on a bench opened 1 to 2.4 cells away, on the
  nearest open cell. They now open exactly where they were saved and step out from there. A person placed by a tap
  still moves to the nearest open cell. A vehicle saved in the middle of a turn can still open up to about half a cell
  away, on its lane.
- **The same ground:** a test makes hills, water, mountains, roads and an undo on two example scenes and checks every
  corner height, cell kind and color against the scene opened afresh.

## 0.67.0 — the desktop app

The last step to big land: the engine as an app with its own window.

- **Desktop app:** the new `desktop/` folder makes the engine an app for Windows, macOS and Linux, made with Electron
  45.8.2. It opens the engine from its own files at `diorama://app/`, so it needs no web server, and modules, fetch and
  the saved scene work as they do on one.
- **Offline and closed:** the page runs sandboxed with no Node.js; every request that is not one of the engine's files
  is refused, so the app sends nothing to the internet; links to web pages open in the computer's browser, and the
  page is never asked for a camera, microphone or place. Only one window opens; starting the app again brings it
  forward.
- **More memory:** the page may use 4 GB of JavaScript memory, more than a browser tab usually gives, for big land.
- **How to start it:** with Node.js 22.12 or newer, `npm install` and `npm start` in `desktop/`, or on Windows a
  double-click on `desktop/start-desktop-windows.bat`. `npm run dist` makes an installer for the computer it runs on
  (Windows setup and portable .exe, macOS .dmg, Linux AppImage), unsigned, and publishes nothing.
- **Same engine:** the web page, the example scenes and the parts are unchanged. `tools/set-version.mjs` also writes
  the desktop app's version, and a test checks that every file the page reads is packed into the app.

## 0.66.0 — grounds up to 2000 x 2000, traffic by zone, the big land example

The fourth step to big land: the big ground opens.

- **2000 x 2000:** a ground can now be up to 2000 cells a side (400 before). Grounds up to 400 x 400, every example
  scene but the new one among them, work and look exactly as before.
- **Ways found near:** on a ground bigger than 400 x 400 a person looks for a way only within a box around where they
  are and where they are going (48 cells of room around both), led toward the goal, and a goal more than 640 cells
  away has no way. Before, each walk read the whole ground: on a 2000 x 2000 test town one step of the world took
  334 ms; now it takes about 1 ms.
- **Traffic by zone:** a big ground is cut into zones of 256 x 256 cells. Each zone's cars are stepped with only the
  cars in it and the zones next to it, and each person watches only the vehicles there, so a step grows with the
  number of movers and not with their square. Cars, boats and people in squares the camera cannot see are not drawn;
  trains and planes always are.
- **More room for movers:** a big ground holds 40 vehicles and 60 people per zone, up to 320 and 480; up to 400 x 400
  it is 40 and 60 as before. The page says how many when the limit is reached.
- **Faster big grounds:** hills a point is out of reach of are skipped, the shore of painted water is worked out only
  near the water, the sea's wavy shore keeps the points it has worked out, and the height of each cell is worked out
  once until the heights change. The new example opened in 22 seconds before these and opens in about 5 now (without a
  browser). A big ground keeps its color jitter in single precision, half the memory.
- **Near plane:** on a big ground the camera's near plane follows how far it is from what it looks at, so it can come
  down to a street and still see the whole land from high up.
- **Big land example:** a 2000 x 2000 land with mountains to the north, the sea to the south and a lake, four towns
  joined by long roads, farms and forests between them, 9418 parts, 51 vehicles and 72 people. It opens over the west
  town. It is for a computer; `node tools/big-land.mjs` writes it again.
- `engine/core/zones.js` has the zone size and limits (`moverLimits(w, d)`); `stepMovers` takes the movers next door as
  a fifth argument; `ground.shownAt(x, z)` says whether a square is on show.

## 0.65.0 — copies drawn together sooner, smaller scene files

The third step to big land.

- **Drawn together sooner on big land:** on a ground of more than 16 squares (more than 256 x 256 cells) a kind whose
  copies differ (a tree) is drawn from look-alikes from 12 copies instead of 32. A big land holds many kinds, a few
  dozen of each, and each copy drawn alone costs a handful of draw calls: a 400 x 400 test with 145 kinds, 20 of each,
  went from 608 parts drawn alone to 60, and from 3271 meshes to 1824. Smaller grounds, every example scene among them,
  are drawn as before.
- **Smaller scene files (format 0.9):** parts placed one after another with the same settings and turn are written
  once, as a run of places and the number their ids start from; empty settings and a turn of 0 are left out. The page's
  file, autosave and share links use it, with each part, run or mover on one line. A 400 x 400 test town of 4500 parts
  went from 730 KB to 59 KB. The order of the parts stays the same, so a scene opens exactly as it was saved. Files
  from 0.2 to 0.8 still open; a 0.9 file needs 0.65 or later.
- `engine.serialize({ compact: true })` gives format 0.9; `engine.serialize()` still gives one entry per part.
  `packParts`, `unpackParts`, `compactScene` and `sceneText` are in `engine/core/scene.js`.

## 0.64.0 — far things drawn simpler

The second step to big land. Up close nothing changes, and every example scene looks as before from where the camera
starts.

- **Far hills:** a hilly square of ground (0.63) seen from far away is drawn from every 2nd, 4th or 8th corner
  instead of every corner: every 2nd where one cell covers 3 to 6 pixels, every 4th from 1.5 to 3, every 8th under
  that (half as many pixels counted in light mode). A thin wall along its edges, from the highest to the lowest true
  height on each stretch, hides the seam with a neighbour drawn in more detail. A square only changes step a little
  past the edge between two steps, so a slow zoom does not make it flicker, and it keeps its full shape when that has
  fewer triangles (a mostly flat square). Flat squares are already a few big triangles and stay as they are.
- **Thin things far away:** road lines, crosswalks and other road marks, sleepers and rails are left out where one cell
  covers under two pixels; the road colors and the rail bed stay.
- **Far parts on their own:** a part drawn by itself (not one of many copies) that would be under 8 pixels across
  (14 in light mode) is drawn from a rough copy of each piece, made the way copies drawn together get theirs since
  0.39, and is drawn in full again as you come closer. Removing it lets go of both shapes.
- `trimView()` now also gives `rough` (parts drawn rough), `fine` (thin meshes left out) and `chunks.coarse`
  (squares drawn coarse).

## 0.63.0 — chunks

The first step to big land (0.66 opens grounds up to 2000 x 2000). The top of the ground is drawn in squares of
64 x 64 cells instead of one mesh:

- **Only what the camera sees is drawn:** each time the view is trimmed (0.39), the squares outside the view are hidden.
  Road marks, round road ends, bridges and tunnels and the rail bed are cut into one mesh per square the same way, so
  the picture leaves those out too. Parts and copies were already left out by the view trimming.
- **Only what the camera sees is built:** a ground of more than 16 squares (over 256 x 256 cells) builds a square's
  shape only once the camera sees it, and lets the oldest unseen shapes go once more than 48 are built. New hills
  rebuild the squares on show at once and the rest when they are next seen.
- **Clicks land everywhere:** a click on a square whose shape is not built yet still finds the ground, from the
  heights, at the same point the shape would give.
- **Nothing changes on small grounds:** a ground up to 64 x 64 cells is one square, so every example scene has
  exactly the shape it had. `createEngine(canvas, { trim: false })` or `setTrim(false)` shows every square.
- `ground.chunkInfo()` and the `chunks` field of `trimView()` say how many squares there are, are built and are shown.

## 0.62.0 — full check

A third round of checking, like 0.41 and 0.51: every example scene ran for three minutes with nothing broken, stuck
or missing, and the fantasy glade ran six minutes while being edited with steady memory. Four things came up and are
fixed:

- **Short dead ends:** a bus, an army truck, a tanker or a tank on a road only two or three cells long, or at the end
  of a short side road, could stop for good, each waiting on another. Vehicles going the other way on the same road no
  longer block a crossing, a vehicle turning round no longer waits on one already far down the road it turns into, and
  when vehicles still end up waiting on each other in a ring for six seconds, one of them drives on for a moment as if
  the other were not there, which breaks the ring.
- **One manifest file:** `tools/freeze-parts.mjs` now also writes `parts/manifests.json`, the manifest of every
  released part in one file. The engine reads it once and checks each part against it, and reads a part's own
  `manifest.json` only when the part is not in it. A host that can serve only so many files needs one file instead of
  two hundred. `freeze-parts --check` and the tests make sure it matches.
- **More room for packs:** up to 32 packs (was 16) and 96 parts in a pack (was 64), since the pack list and the
  today's town pack were full.
- **Old road gaps:** a scene saved before 0.59, with road pieces drawn to stop just short of each other (a bridge drawn
  on its own, say), now has those gaps joined when it loads, the way a newly drawn road is joined, so cars no longer
  turn round at both ends. Nothing is stretched over a part, and scenes whose roads already meet load exactly as saved.

## 0.61.0 — fantasy

- **Nine fantasy places:** an original storybook world, not taken from any book, game or film: a round stone wizard
  tower with a pointed roof, a little balcony and a glowing orb that floats above the spire (three roof colors); a stone
  portal of leaning standing stones with a turning disc of light (blue, violet or green); a crystal cluster (four
  colors, two sizes); a mushroom house with a spotted cap, a round door and glowing windows; a floating island with a
  tree, a boulder and a thin waterfall down to a pool, bobbing slowly; a fairy ring with little lights drifting over it
  after dark; a huge elder tree hung with lanterns that follows the season; a potion stall with a striped awning,
  shelves of bright bottles and a bubbling pot; and a standing stone carved with plain glowing grooves (no real script).
  They glow softly by day and brightly after dark.
- **Wizards and a griffin:** a new person with the job `wizard`, in a long robe and a tall pointed hat, who lifts a
  staff high and turns slow circles with the other hand while working at the wizard tower; and a griffin that flies,
  with a bird's front, a cat's back and broad feathered wings.
- **Portals:** a part can say `does: ['portal']`. Where a scene has two portals or more, people now and then walk into
  one, vanish in its light for a moment and come out of another one chosen by chance, then go on from there. Scenes
  with fewer than two portals choose exactly as before.
- **Packs:** a new **Fantasy** pack. The elder tree is a sight people walk over to look at, like a landmark.
- **Example:** a Fantasy glade on a summer morning: two wizard towers, three portals, mushroom houses, a potion stall,
  the elder tree, a floating island over a pond, crystals and glowing stones along the paths, wizards, villagers and
  children, with a griffin and a dragon in the sky.
- **Fix:** a web host that answers a missing manifest with its own page (HTML) no longer stops the part from loading;
  the part gets the full check, as when the manifest is simply not there.

## 0.60.0 — landmarks

- **Ten landmarks:** look-alikes of famous places, with no logos, flags, plaques or lettering: a lattice iron tower
  (lit gold at night with a lamp on top), a torch statue on a pedestal (the flame glows), a leaning bell tower in
  white marble (floodlit at night), a stone pyramid with a few fallen blocks, a small stone pagoda (two stone tones),
  an old arena ruin with its wall broken away on one side, a sail-roof hall of white shells with glowing glass fronts,
  a palace gate with three arched passages and a two-tier roof, a broadcast tower with a blinking beacon and a colored
  night wash (three colors), and a stone circle on grass that follows the season. Snow settles on ledges and roofs.
- **Tour guides:** a new person with the job `guide`, in an orange, teal or red jacket with a cap and a bag, who holds
  up a furled umbrella and points now and then while working.
- **Sightseeing:** a part can say `does: ['visit']`. On dry days between 9:00 and 18:00 people now and then walk to the
  nearest landmarks and stand in front, facing them, up to three at a time; they go home when rain or snow starts.
  Landmarks that also take `guide` give a tour guide a working spot at the front corner. Scenes without landmarks
  choose exactly as before.
- **Packs:** a new **Landmarks** pack. Joseon village gains the palace gate and the stone pagoda.
- **Example:** a Landmark park scene on a spring morning: the landmarks along two paths, benches, lamps, trees and a
  fountain, tour guides and visitors, a bus and cars on the ring road, and boats on the water by the sail-roof hall.

## 0.59.0 — tunnels and bridges

- **Bridges:** a road drawn over water gets a bridge by itself. Over a stream it is a short bridge on piers; over a
  river of 6 cells or more it is a long bridge with two white towers, cables and lamps that come on at night, high
  enough for boats to pass under its middle (not through its towers, or under a low bridge). A road may cross up to 24
  cells of water and must start and end on land. Before, a road could not cross water at all.
- **Tunnels:** a road may carry `tunnel: true`. Where it runs through ground higher than its ends it goes straight
  through the hill, with a concrete portal and two lamps at each end, and vehicles drive out of sight inside. Drawing
  a road into a hill about 2 cells or more high sets it by itself; `addRoad(..., { tunnel: false })` goes over instead.
  The flag is kept when saving, cutting a road and in replays.
- **Traffic:** vehicles climb the ramps, tilt on the slopes and keep above the water on a bridge. Roads and rails may
  not cross on a bridge or in a tunnel (`spanCrossing`).
- **Eight parts:** tanker truck, car carrier (six cars of mixed colors on two decks), motorcycle with a rider, camper
  van (windows glow at night), guardrail, traffic cones, road sign gantry (green or blue, plain arrows only, lit at
  night) and highway lamp. No logos, route numbers or lettering.
- **Packs:** a new **Tunnels and bridges** pack. Today's town gains the motorcycle and the tanker truck.
- **Example:** a Tunnels and bridges scene on a summer afternoon: two long bridges over a river, two short ones over a
  stream, a tunnel through a wooded hill, and many kinds of traffic, with boats on the river.
- **Fixes from a first try on a phone:**
  - A road drawn to stop a cell or so short of another road on the same line now reaches it and joins it, and one
    that stops just short of a road across its way reaches its middle. Before, a bridge drawn as its own piece stayed
    cut off, and cars placed on it turned round on the bridge for ever.
  - Dead ends are round: the road itself ends in a half circle, colored like the road in every season, in place of
    the round white mark of 0.56. A road that runs to the edge of the ground keeps its square end.
  - Guardrails next to each other join into one rail, also round corners and on a slant (a corner neighbor counts),
    and the beam turns down into the ground by itself where a run stops. Parts can ask for corner neighbors with
    `joinsDiagonal: true` next to `joins`.
- Scenes without bridges or tunnels drive exactly as before; their dead ends are now round.

## 0.58.0 — army base

- **Eleven parts:** barracks (lit windows at night), guard post (a striped barrier arm that lifts now and then),
  watchtower (a searchlight that sweeps, its lens glowing at night and in fog), field tent (the canvas ripples, and it
  glows inside at night), sandbag wall, supply crates, obstacle course (tyres, a wall, a beam and swaying ropes), army
  truck, scout car, tank (its turret turns; it never fires) and soldier. No insignia, flags, numbers or lettering.
- **A new job:** soldier. Soldiers drill in front of the barracks, stand guard at the guard post, train on the obstacle
  course and keep watch in the watchtower. Now and then a soldier salutes.
- **Convoys:** a road vehicle with `convoy: true` drives in a column. One close behind another takes the same turns,
  the column keeps to the speed of its slowest vehicle, and when one drops back the ones in front ease off for it. The
  army truck, scout car and tank are convoy vehicles. Other vehicles drive exactly as before.
- **Packs:** a new **Army base** pack. Today's town gains barracks, a guard post, sandbags, army trucks, a scout car
  and soldiers; the 1980s street gains a guard post, sandbags, army trucks and soldiers. The Joseon, medieval and
  near-future packs stay as they were.
- **Example:** an Army base scene on an autumn morning, with two convoys on the road and soldiers at work.
- **Fix:** the City hall square and Airport examples were missing from the examples menu; they are back, with the new
  Army base.

## 0.57.0 — airport

- **Ten parts:** runway (edge lights that come on at night and in bad weather), airliner, airport terminal (a glass
  front under a curved roof, with a boarding bridge), control tower (a turning radar and a red light on top), hangar,
  windsock (stands out in rain and snow, hangs limp in fog), boarding stairs, baggage tug (a flashing amber light,
  pulling a cart of suitcases), pilot and ground crew. No airline names, logos, runway numbers or lettering.
- **Two new jobs:** pilots work in the terminal; ground crew work in the hangar, one of them out in front waving two
  orange wands, and in the control tower.
- **Planes that land:** a part with `runway: true` is a runway, and a plane with `lands: true` now and then flies out
  past one end, lines up with the center line, glides down, rolls to a stop, waits and takes off again. One plane
  uses a runway at a time. Planes made before this never land and fly as before.
- **Packs:** a new **Airport** pack. Today's town gains the airport parts; the 1980s street and the near-future city
  gain an airliner, pilots and a few others. The Joseon and medieval packs stay as they were.
- **Example:** an Airport scene on a summer morning, with two airliners taking turns on the runway.

## 0.56.0 — city hall

- **Eight parts:** city hall, clerk, library, clock tower (a plain face with marks and no numbers), fountain (people
  sit on its rim), notice board, flower planter and sculpture. Like every part here they carry no flags, emblems,
  writing or logos.
- **A new job:** clerk. In working hours clerks go to a city hall or a library, which both take them.
- **Packs:** a new **City hall square** pack holds the eight parts with people, trees, benches, lamps, a police box and
  a bus stop. Today's town and the near-future city gain city hall parts, and the 1980s street gains a city hall,
  clerks and a notice board. The Joseon and medieval packs stay as they were.
- **Example:** a City hall square scene on an autumn morning, with clerks on their way to work and a short side street
  that ends in a turning loop.
- **Turning round at a dead end:** a car or bus at the end of a road used to turn on the spot. On roads two cells wide
  or more it now swings out and drives round a smooth loop inside the road's end, and the road gets a round white mark
  in the middle of the loop, where the yellow center line stops. Roads one cell wide, or too short for a loop, turn as
  before. The road's own corners stay square, because the ground is drawn by cells.

## 0.55.0 — fixes from real use

Things that came up while using the engine on a computer. No new parts.

- **Pack row with a mouse:** on a computer the later packs could not be reached, because the row only scrolled by
  touch. Now the mouse wheel moves it sideways, it can be dragged, and ‹ › buttons appear at its ends when it does not
  fit. The chosen pack scrolls into view.
- **Rails join:** a rail drawn one cell past a corner, one cell short of another rail, or diagonally next to one, now
  joins it instead of leaving two dead ends. A gap of one cell in a straight line closes. Side-by-side rails of the
  same direction still stay apart, and nothing joins through a cell a part stands on.
- **Round corners:** where two rails meet at a right angle the track bends round in a quarter circle, and trains
  follow the bend instead of turning on the spot. Crossings stay square.
- **Double track ends:** the two short links at each end of double track are now round, so the ends are loops.
- **Sleepers:** on straight track they lay along the rails by mistake; they now lie across.
- **Video:** recordings flickered and jumped. Four causes are fixed: the screen's own trimming (parts left out or drawn
  rough for the editor's view) was carried into the video, so now every part is drawn in full while recording; at
  24 and 25 fps frames alternated between half a step early and on time, so each frame is now drawn at its exact time;
  the shadow area grew and shrank with the camera, so it now only grows during a recording; and the software encoder
  is tried first, with a key frame every second, since some hardware encoders give broken blocks.
- Roadmap moved by one: 0.56 city hall, 0.57 airport, 0.58 army base, 0.59 tunnels and long bridges, 0.60 landmark
  look-alikes, 0.61 fantasy, 0.62 another check, then the big land stage.

## 0.54.0 — people of the world

Ten people in traditional dress from many countries, drawn plainly and respectfully, with no caricature or
exaggerated features. Skin tone and hair are chosen on their own, so any skin and any hair go with any dress. Each has
four color sets (`tone`). They walk, sit, shop and go home like any person; long skirts and robes take shorter steps
and fold up when the person sits.

- **Hanbok** (Korea): a short jacket with a long tie ribbon over a full high-waisted skirt (`cut` 0) or roomy
  trousers (`cut` 1). Also in today's town and the Joseon village.
- **Kimono** (Japan): a straight robe with deep sleeves, a crossing white collar and a wide sash tied at the back.
- **Qipao** (China): a fitted dress to the knee with a standing collar, knotted buttons and a contrasting trim.
- **Ao dai** (Vietnam): a fitted long tunic split into front and back panels over loose trousers.
- **Sari** (South Asia): a wrapped skirt with a bright border and its loose end draped over the left shoulder.
- **Boubou** (West Africa): a wide flowing robe with broad sleeves and embroidery at the neck and chest.
- **Deel** (Mongolia): a long robe wrapped across the chest, a bright sash and tall boots.
- **Poncho** (the Andes): a woven poncho with bands of color over a dark sweater.
- **Kilt** (Scotland): a checked kilt to the knee with a sporran, knee socks and a jumper.
- **Tracht** (the Alps): a dirndl with blouse, bodice and apron (`cut` 0) or leather shorts with braces (`cut` 1).
- New pack **People of the world** (`world`): the ten dresses with plain neighbors (houses, a shop, market stalls,
  benches, lamps, a well, trees).
- New example scene **World square** (`world-square`): a market square where all ten meet, the same dress worn with
  different skin and hair.
- No flags, writing, badges or logos anywhere.
- Roadmap: a later "big land" stage after 0.61, aiming at a 2000 x 2000 ground with chunked loading, simpler
  far-away shapes, instanced drawing and a desktop app.

## 0.53.0 — people at work

People now have jobs. Ten worker parts and two workplaces, placed in the packs and scenes where they fit. A worker
goes about like anyone off duty; in their own working hours (starting between 8:00 and 9:30, ending between 16:30
and 18:30) they walk to a place that takes their job and work there, and go home in the evening. Everyone without a
job chooses exactly as before.

- **Police officer** (today's town, 1980s city): one stands guard in front of the police box waving an orange baton,
  the others are inside.
- **Firefighter** (today's town): works at the fire station, two with a hose on the apron beside the fire engine.
- **Doctor** and **nurse** (today's town, near-future city): work inside a clinic.
- **Cook** (today's town, 1980s city, seaside town): works at a restaurant, a tent bar or a bread oven.
- **Shopkeeper** (today's town, 1980s city, near-future city, seaside, railway): works at shops, stores, market
  stalls and fish markets; at a market stall they stand behind the counter.
- **Teacher** (today's town): teaches inside the school.
- **Mail carrier** (today's town, 1980s city, railway, steam railway): goes round the post boxes one after another
  and holds up a letter at each.
- **Street cleaner** (today's town, 1980s city): goes round benches, bus stops, lamps and recycling corners.
- **Farmer** (Joseon and medieval villages): goes round vegetable gardens, straw stacks, beehives and wells.
- **Police box** (1×1) and **clinic** (2×1): plain buildings with lit windows after dark and snow on the roof in
  winter, with no crest, cross, sign or lettering.
- Workers wear plain clothes of their trade with no badge, emblem or name, and hold the tool of their job only at work.
- Part contract: a person can say `job`, and a part that does the new activity `'work'` says which jobs it takes
  with `jobs`. The validator checks both. Older parts take workers too (a fire station takes firefighters, a school
  teachers, a shop shopkeepers), so old scenes get workers without any change.

## 0.52.0 — many kinds of trees

The first of the versions that widen the themes. Ten kinds of tree, each one part, each placed in the packs and
scenes where it belongs. They all turn with the seasons, hold snow in winter and while it snows, and sway a little in
the wind. Each is four or five meshes and between about 180 and 540 triangles, and fits its cells at every height.

- **Ginkgo** (today's town, 1980s city, near-future city): a tall narrow tree that turns bright yellow in autumn and
  drops a yellow carpet of leaves around its foot.
- **Cherry tree** (today's town, 1980s city): pink blossom in spring with fallen petals under it, green in summer.
- **Maple tree** (today's town, railway): red, orange or crimson in autumn (its `tint` picks which), with fallen leaves.
- **Persimmon tree** (Joseon village): orange fruit that ripens in autumn and keeps hanging on the bare branches in winter.
- **Bamboo clump** (Joseon village): green all year, with jointed canes.
- **Weeping willow** (Joseon village): long hanging branches.
- **Oak tree** (medieval village, steam railway): broad and round, brown in autumn.
- **Fir tree** (medieval village, steam railway): evergreen, snow on its tiers in winter.
- **Palm tree** (seaside town): a leaning trunk and coconuts, green all year.
- **Birch** (near-future city, railway): a slim white trunk, yellow in autumn.
- Every tree has its own leaf material, so one tree turning never paints another, and the engine still draws many
  copies of a tree together.
- Each pack's description now names its trees, and each pack's scene has two or three of them.
- Tests: `test/v052.test.mjs` checks that every pack holds its trees with names in both languages and a Korean
  counting word, that each tree fits its cells and height at every height, the colors of each season, snow, fallen
  leaves, fruit, sway, and that every scene loads its trees. 583 tests in all.

## 0.51.0 — a check for adding parts

A second check like 0.41, aimed at what comes next: more parts, more packs and more sets, version after version.
Placing many parts was measured first and holds up (88 kinds of part, 880 placed, 60 vehicles on a 240 x 240
ground: about 1.6 ms of the engine's own work per frame, a 70 KB scene file, about 60 MB of memory; the graphics
card was not measured). The fixes are on the way parts get added.

- **Pack text is no longer cut in the middle of a sentence.** A pack's `about` may now run to 600 characters and its
  `style` to 800 (they were 300 and 400, and six packs' English text was being cut). Text past a limit is cut at the
  end of its last whole sentence.
- **Nothing is left out without a word.** `packWarnings` and `indexWarnings` (engine/core/pack.js) say what a limit
  would cut or leave out: parts past 64 in a pack, packs past 16, sets past 64 (raised from 32), long titles, names,
  about and style text. The page writes these in the browser console, and the shared pack test fails on any of them.
  The limits are in one place, `PACK_LIMITS`.
- **One test for every pack and set.** `test/v051.test.mjs` looks over every pack and set at once: each part is
  released and unchanged, its manifest matches, it has an English and a Korean name in the app and a Korean counting
  word, and nothing is cut. A new part that misses any of these fails at once, whatever version adds it.
- **A part the network missed is read again.** A part file or manifest that could not be read because the network
  failed or the server was busy (no answer, 408, 429 or 5xx) is no longer kept as failed: the next time the part is
  needed, it is read again. A missing file (404) still stays missing.
- **Released parts load about four times faster.** A part whose file matches its manifest is built once with its
  defaults when a page opens it, instead of nine times; it already passed all nine when it was released, and
  `npm test` still runs all nine on every part. All 121 parts now load in about 0.2 s of the engine's work in Node
  (about 0.8 s before).
- **Picker pictures free their shapes.** Each picture of a part is kept, but the shapes it was drawn from are let go
  of the graphics card right away, so memory no longer grows with every part in the picker.
- **Packs and sets are read all at once** instead of one after another, kept in their index order.
- Roadmap: 0.52 to 0.60 widen the themes (trees, people at work, people from many countries, a city hall, an airport,
  an army base, tunnels and long bridges, real landmarks as look-alikes, fantasy), and 0.61 is the next check.

## 0.50.0 — movers for every pack

The ninth and last of the versions that fill the packs that exist. Every pack now has cars, planes or boats of its
own time. Movers are drawn one by one, so each new one joins its pieces into a handful of meshes (two to seven,
three to five for most): the plain pieces share one painted material, and only lights and turning parts keep
their own.

- **Fifteen new movers.** For the town of today, `taxi@1` (roof sign lit at night and in rain or fog) and
  `helicopter@1` (2×2, main and tail rotors spin, a blinking beacon). For the Joseon village, `ox-cart@1` (1×2, rice
  sacks or firewood, the ox nods, a paper lantern) and `sail-boat@1` (1×2, a ribbed cloth sail that sways). For the
  1980s city, `three-wheeler@1` (a three-wheeled truck with crates) and `retro-bus@1` (1×2, a boxy city bus whose
  windows light up after dark). For the medieval village, `horse-cart@1` (1×2, open or under a canvas cover, the
  horse's head bobs) and `cog-ship@1` (1×2, a square sail that swells; plain, striped or patched). For the seaside
  town, `car-ferry@1` (1×2, two cars on deck, navigation lights) and `seaplane@1` (2×2, floats and a spinning
  propeller). For the near-future city, `air-taxi@1` (2×2, four ducted rotors and a light strip) and `cargo-pod@1`
  (a driverless delivery pod). For the railway, `container-truck@1` (1×2, four container colors). For the steam
  railway, `biplane@1` (2×2, a wooden propeller, no lights or markings) and `paddle-steamer@1` (1×2, the stern wheel
  turns and the funnel puffs smoke). Lights come on at dusk, night and dawn and in rain or fog. All are frozen, all are
  named in English and Korean with a Korean counting word, and none carries a brand, logo, number or writing.
- **The scenes use them.** A taxi and a helicopter in the small town, a sailing boat on the Joseon stream, a
  three-wheeled truck and a city bus in the 1980s street, a car ferry and a seaplane at the seaside, an air taxi and a
  delivery pod in the near-future city, a container truck in the railway town, and a biplane and a paddle steamer
  in the steam valley. The medieval pond's modern boat is now a cog ship. The Joseon and medieval villages have no
  roads, so their carts wait for roads you draw.
- Tests: `test/v050.test.mjs` (the packs, names and counting words; each mover's way of travel, mesh count, cells
  and height at every setting; lights at night and in fog; rotors, propellers, paddles, sails and heads moving; the
  scenes loading every new mover; a cart refused off the road and a boat refused on land). The earlier pack tests now
  check for at least the parts they added rather than an exact count, so a later version can add more.

## 0.49.0 — more parts for the medieval village

The eighth of the versions that fill the packs that exist. The medieval village pack had six parts of its own; it now
has six more, and a small dragon flies over the roofs.

- **Six new parts for the medieval village.** `blacksmith@1` (2×1 stone forge under a lean-to roof of slate or tile,
  with a chimney, coals that flicker all day and glow brighter at night, an anvil, a trough and a tool rack),
  `chapel@1` (2×2 stone chapel with a bell tower and spire; the windows glow after dark and in rain or fog, and the
  bell swings at 6, 12 and 18 o'clock; two stone colors), `gatehouse@1` (2×1 two towers over an arch; the portcullis
  is raised by day, comes down slowly at dusk and stays down until dawn, and torches burn at night), `bread-oven@1`
  (1×1 clay oven whose fire is bright from 4:00 to 10:00 while the bread bakes), `beehives@1` (1×1 straw skeps under
  a thatched shelter among flowers that brown in autumn; hooded in winter) and `vegetable-garden@1` (2×1 cabbages,
  leeks, bean poles and a scarecrow; small in spring, yellow with pumpkins in autumn, bare under snow in winter). All
  take snow in winter, all are frozen, and all are named in English and Korean. No crosses, coats of arms, writing or
  emblems.
- **A small flying dragon.** `dragon@1` (2×3 air mover), made with another AI and checked here: bat wings that flap
  at the shoulders, a swaying tail and head, and eyes, a mouth and a chest ember that glow at dusk and at night. Its
  88 pieces are joined into 11 meshes, one per material for the body, the head, the tail and each wing, since air
  movers are drawn one by one. The wing skin now has a turned-over copy of every triangle, so the side away from the
  sun is lit instead of nearly black.
- **The medieval village scene uses them.** A gatehouse in the gap of the north wall, a chapel, a forge and a bread
  oven in the middle of the village, beehives by the west houses, a vegetable garden in the south, and the dragon
  flying overhead.
- **Village green set.** The Sets chip has a seventeenth set: **Village green** (8 x 4: a chapel, a forge, a bread
  oven, beehives, a market stall, a well, benches, two vegetable gardens, a hay cart and a tree). The gatehouse stays
  out of it, since it belongs in a wall.
- Tests: `test/v049.test.mjs` (the pack and the names, the forge and chapel lights, the bell at noon and not at ten,
  the portcullis coming down at night inside its walls, the oven's morning fire, the garden's seasons and the hooded
  hives, snow on every building, the dragon's mesh count, two-faced wings, glow and flapping, the scene loading every
  part and the dragon, the set in all four turns with one undo). The medieval test now counts the scene's parts from
  the scene file.

## 0.48.0 — more parts for the seaside town

The seventh of the versions that fill the packs that exist. The seaside town pack had five parts of its own; it now
has six more, from the breakwater to the beach.

- **Six new parts for the seaside town.** `tetrapods@1` (2×2 shore part: a sea wall with a walkway on the land row
  and a heap of tetrapods tumbled into the water in front, three layers deep; white spray leaps between them in rain),
  `seafood-restaurant@1` (2×1 raw fish restaurant with a row of lit fish tanks out front; windows and tanks glow after
  dark and in rain or fog; three roof colors), `gear-pile@1` (1×1 nets with floats, rope, rubber tubs, foam boxes, a
  tarp and traps; three net colors), `gull-post@1` (1×1 mooring posts with a gull on each that now and then stretches
  and flaps its wings, still at night and in rain or snow), `beach-parasol@1` (1×1 striped parasol over two sun
  loungers, furled in winter; three stripe colors) and `lifeguard-tower@1` (1×1 lookout whose flag streams in the wind
  and shows green, yellow or red with the weather). All take snow in winter, all are frozen, and all are named in
  English and Korean. No brands, prices, logos or readable text.
- **The seaside town scene uses them.** A breakwater on the shore near the lighthouse, a raw fish restaurant beside
  the fish markets, a gear pile in front of them, gulls beside a pier, and two parasols and a lifeguard tower on
  the western beach.
- **Beach front set.** The Sets chip has a sixteenth set: **Beach front** (10 x 5: two raw fish restaurants, gear
  piles, gulls on their posts, two huts, lamps, benches, a pine, a lifeguard tower and five parasols). The breakwater
  stays out of it, since sets go down on dry land.
- Tests: `test/v048.test.mjs` (the pack and the names, the breakwater reaching into the water with spray only in rain,
  the restaurant lights, snow on every new part and the parasol furling, the gulls flapping inside their cell and
  sitting still at night, the flag colors and swing, every color within the height limit, the scene loading every
  part, the set in all four turns with one undo).

## 0.47.0 — more parts for today's town

The sixth of the versions that fill the packs that exist. Today's town pack had mostly shared everyday parts; it now
has six more buildings and street pieces of its own.

- **Six new parts for today's town.** `convenience-store@1` (2×1 small all-hours store with a lit glass front,
  shelves, a blank colored band and a table under a parasol; three band colors), `gas-station@1` (2×2 filling station
  with a canopy that lights underneath after dark, two pump islands, a small shop and a blank sign; three accent
  colors), `fire-station@1` (2×2 red and white fire station with two garage doors, a hose-drying tower and a parked
  fire engine; windows and door lamps glow after dark), `vending-machine@1` (1×1 two drink machines that glow after
  dark, with a can bin; three colors), `recycling-bins@1` (1×1 four sorting bins under a light roof) and
  `outdoor-gym@1` (2×1 park exercise machines whose air walker pedals swing on dry days; three color pairs). All take
  snow in winter, all are frozen, and all are named in English and Korean. No brands, prices, logos or readable text.
- **The small town scene uses them.** A filling station by the top road, a fire station facing the bottom road, a
  convenience store with vending machines and a recycling corner in the lower left block, and an outdoor gym in the
  upper right block.
- **Town corner set.** The Sets chip has a fifteenth set: **Town corner** (10 x 5: a fire station, a convenience
  store with vending machines and a recycling corner, a filling station, an outdoor gym, a shop, two houses, trees,
  benches, a postbox, lamps, a bus stop and a fence with a gate).
- Tests: `test/v047.test.mjs` (the pack and the names, lights after dark and in rain, snow on every new part, the
  swinging pedals staying inside the cells and stopping in rain, every color within the height limit, the scene
  loading every part, the set in all four turns with one undo).

## 0.46.0 — more parts for the near-future city

The fifth of the versions that fill the packs that exist. The near-future city pack had five parts of its own; it
now has eleven.

- **Six new near-future parts.** `vertical-farm@1` (2×2 open white tower of four to six growing floors with planter
  rows of greens, glass rails and solar panels on the roof; its grow lights glow violet after dark and in rain or
  fog), `wind-turbine@1` (1×1 small turbine on a slim mast whose three blades turn all the time, faster in rain and
  snow and slower in fog; a red light on top blinks after dark), `parcel-locker@1` (2×1 bank of parcel lockers in
  three door sizes with a blank screen and a light strip, under a solar canopy; three accent colors),
  `robot-sweeper@1` (1×1 round street-sweeping robot with spinning side brushes that goes round its patch and parks on
  its charging pad in rain and snow; its eyes glow after dark), `scooter-dock@1` (1×1 docking rail with one to four
  shared e-scooters and status lights; three colors) and `pocket-park@1` (2×2 small square with a lawn, a round pool
  with a bubbling jet, planters, a bench under a green pergola and four light posts). All take snow in winter, all
  are frozen, and all are named in English and Korean. No brands, logos or readable text.
- **The future city scene uses them.** Two vertical farms, a pair of wind turbines, a parcel locker near the towers,
  two scooter docks by the roads and a pocket park with a sweeping robot.
- **Green corner set.** The Sets chip has a fourteenth set: **Green corner** (10 x 5: a vertical farm, a glass tower,
  a pocket park, two wind turbines, a parcel locker with a drone pad, e-scooter docks, two sweeping robots, an
  unstaffed shop, trees, a bench, lamps, a bus stop and charging posts).
- Tests: `test/v046.test.mjs` (the pack and the names, the farm floors and grow lights, the turbine speeds and light,
  the robot staying in its cell and going home in rain, the scooter count, snow and lights on the locker, dock and
  park, the scene loading every part, the set in all four turns with one undo).

## 0.45.0 — more parts for the 1980s city

The fourth of the versions that fill the packs that exist. The 1980s city pack had six parts of its own; it now has
twelve.

- **Six new 1980s parts.** `bathhouse@1` (2×2 two-storey red-brick public bath with a tall round chimney, a water
  tank and a blank sign on the roof; its windows glow after dark while it is open, 5:00 to 21:00; three brick
  colors), `apartment-block@1` (3×2 concrete slab of three to five storeys with a balcony on every upper floor, window
  bands that light after dark and in rain or fog, a colored stripe on each end, a stair tower and a water tank; no
  numbers), `pojangmacha@1` (1×1 orange tarp tent bar with a counter, a bare bulb and stools; open 17:00 to 3:00, when
  the bulb lights and the tarp glows after dark), `playground@1` (2×2 sand lot with a slide, a two-seat swing and a
  seesaw; three colors), `delivery-bike@1` (1×1 parked step-through motorbike with a delivery box; three colors) and
  `bottle-crates@1` (1×1 piles of plastic bottle crates one to three high). All take snow in winter, all are frozen,
  and all are named in English and Korean. No brands, logos or readable text.
- **The 1980s city scene uses them.** Two apartment blocks and a bathhouse at the top of the town, a tent bar on each
  side of the crossing, a playground, and motorbikes and bottle crates by the corner stores.
- **Apartment corner set.** The Sets chip has a thirteenth set: **Apartment corner** (10 x 5: two apartment blocks, a
  bathhouse, a playground, a corner store with bottle crates and a motorbike, two tent bars, a briquette stack, a phone
  booth, trees, utility poles and a postbox).
- The README now has a table of the 1980s city pack's parts.
- Tests: `test/v045.test.mjs` (the pack and the names, the bathhouse hours, the apartment floors and windows, the tent
  bar hours, snow on the playground, motorbike and crates, the crate heights, the scene loading every part, the set in
  all four turns with one undo).

## 0.44.0 — more parts for the steam railway

The third of the versions that fill the packs that exist. The steam railway pack had three railway parts of its own (a
steam train, an old station and a water tower); it now has nine.

- **Six new steam railway parts.** `signal-box@1` (2×2 brick and timber signal box with a band of windows that glow
  warm after dark and in fog, a hipped roof with a stove pipe and an outside stair, three colors), `semaphore@1` (1×1
  post signal with a ladder and an arm that lies flat for stop or rises for clear; its lamp shows red or green after
  dark and in fog), `oil-lamp@1` (1×1 lantern on a post that glows after dark and in fog), `platform-cart@1` (1×1
  station barrow loaded with trunks, milk churns or sacks), `coal-stage@1` (2×1 timber bin heaped with coal, a hand
  crane with its bucket, a wheelbarrow and a shovel) and `goods-shed@1` (2×2 board shed with a sliding door, a canopy
  lamp and a loading bank with crates, three colors). All take snow in winter, all are frozen, and all are named in
  English and Korean. No signs or readable text.
- **The steam valley scene uses them.** A coal stage along the line, a signal box by the river, a semaphore at each end
  of the line, oil lamps and barrows by the station, and a goods shed across the river.
- **Steam yard set.** The Sets chip has a twelfth set: **Steam yard** (10 x 5: a signal box, two semaphores, a coal
  stage with two barrows, oil lamps, a goods shed, a water tower, a hay cart, a timber house, trees and a fence with a
  gate). Lay rails along its back.
- The README now has a table of the steam railway pack's parts.
- Tests: `test/v044.test.mjs` (the pack and the names, the signal box windows, the semaphore arm and lamp colors, the
  oil lamp, the barrow loads and the coal stage snow, the goods shed lamp and roof snow, the scene loading every part,
  the set in all four turns with one undo).

## 0.43.0 — more parts for the railway

The second of the versions that fill the packs that exist. The railway pack had three railway parts of its own (two
trains and a station); it now has nine.

- **Six new railway parts.** `halt-platform@1` (1×4 low platform beside the track with a yellow edge strip, a glass
  shelter and bench, two lamps that light after dark and in fog, and a blank name board; trains stop beside it like
  at a station), `buffer-stop@1` (1×1 end of a siding: a red and white beam with buffers and a red lamp at night and in
  fog), `noise-barrier@1` (1×1 barrier cell that joins its neighbors in straight runs, corners, T and cross, clear or
  gray panels), `bike-rack@1` (2×1 covered rack with two to six bikes), `container-stack@1` (2×1, one or two plain
  containers in varied colors, no names or numbers) and `freight-shed@1` (2×2 corrugated shed with roll-up doors,
  lamps and a loading dock, three colors). All take snow in winter, all are frozen, and all are named in English and
  Korean. Level-crossing gates and junction signals were left out because the engine already draws them on the rails.
- **The railway town scene uses them.** A halt platform on the far side of the line, a short siding with a buffer
  stop at each end, a freight shed and containers beside it, a bike rack by the station and a run of noise barriers.
- **Small halt set.** The Sets chip has an eleventh set: **Small halt** (10 x 7: a halt platform, a run of noise
  barriers, a bike rack, a freight shed, containers, a bus stop, a bench, lamps and a tree by a road).
- The README now has a table of the railway pack's parts.
- Tests: `test/v043.test.mjs` (the pack and the names, trains stopping at the halt platform and its lamps, the buffer
  stop lamp, the barrier joining its neighbors, two wheels per bike, the container heights and the shed lamps, the
  scene loading every part, the set in all four turns with one undo).

## 0.42.0 — more parts for the Joseon village

The first of the versions that fill the packs that exist (0.42 to 0.50). The Joseon village pack had the fewest parts
(seven); it now has thirteen.

- **Six new Joseon parts.** `jeongja@1` (2×2 open pavilion with a raised floor, a low rail and a hipped tile roof whose
  corners turn up; a paper lantern under the eave glows after dark), `watermill@1` (2×2 straw-roofed mill house with a
  big wheel under a wooden trough; the wheel turns, and in winter the water freezes and the wheel stops),
  `treadle-mill@1` (2×1 treadle mill whose pestle rises and drops into a stone mortar by day and rests at night and in
  rain or snow, with or without its straw shed), `jangseung@1` (1×1 pair of carved guardian posts, plain or painted
  faces, no writing), `sotdae@1` (1×1 bird pole with one to three wooden birds) and `straw-stack@1` (1×1 round rice-straw
  stack, golden in autumn). All take snow in winter, all are frozen, and all are named in English and Korean.
- **The Joseon village scene uses them.** A water mill by the stream, guardian posts and a bird pole where the way
  comes in, a pavilion, a treadle mill and two straw stacks.
- **Village entrance set.** The Sets chip has a tenth set: **Village entrance** (9 x 8: two pairs of guardian posts and
  two bird poles by the way in, a pavilion between two pines, a treadle mill under its shed, straw stacks and trees).
- Tests: `test/v042.test.mjs` (the pack and the names, the mill wheel and frozen water, the treadle mill by day and at
  night, the lantern and the snow, the straw color by season, the scene loading every part, the set in all four turns
  with one undo).

## 0.41.0 — a full check of the engine

A version spent on the engine itself, after a check of what to clean up and speed up. Scenes, parts and pictures are
the same as in 0.40.

- **A lighter ground.** The ground's top was two triangles for every cell. Level cells at the same height are now
  joined into larger pieces that still meet their neighbours point for point, and the cell colors live in a small
  picture (a texture) instead of in every corner. An empty 400 x 400 ground draws 4,824 triangles instead of 323,224,
  opens in 70 ms instead of 251 ms and holds 12 MB instead of 51 MB; a 400 x 400 town holds 30 MB of buffers instead of
  67 MB. The colors and heights of every cell are exactly the same as in 0.40 in every example scene and in big towns.
  From the whole ground, a 400 x 400 town draws 1.02 million triangles instead of 1.34 million.
- **Resting when nothing moves.** When the clock is stopped and nothing on the screen can change (no movers, no rain or
  snow, no camera move, no edit), the engine draws no new picture. Parts that move by themselves are drawn every
  second picture. Every call to the engine wakes it. `createEngine(canvas, { idle: false })` or `setIdle(false)` turns
  this off; `redraw()` asks for a picture and `idle` gives `{ on, drawn, rested }`.
- **Faster edits.** Laying or erasing a road repaints the ground instead of building it again, and finding water, ground
  details and road markings looks only near each spot. On a 400 x 400 town: laying a road 470 to 218 ms, erasing one 413
  to 119 ms, raising a hill 341 to 177 ms, undo 586 to 176 ms, changing the season 103 to 71 ms. Ground colors, road
  markings, details, the saved scene and the movers come out exactly as before after each kind of edit.
- **Leaving out what cannot be seen, faster.** The check for parts too small or off screen now asks whole squares of
  copies first and refills only what changed. The parts it leaves out are exactly the same as in 0.40.
- **Removed parts let go of their materials.** Geometries and the materials a part made itself (clones and painted
  colors included) are freed when it is removed, moved or rebuilt; shared palette materials are kept.
- **The version in one place.** `engine/version.js` holds it; the page title, `package.json` and both READMEs follow it,
  `engine.version` gives it, and `node tools/set-version.mjs <version>` changes it everywhere. A test checks they agree.
- **A smaller engine file.** `engine/core/engine.js` went from 2,943 to 2,678 lines: camera feel and camera steps
  (`engine/core/camera.js`), the erase and road previews (`engine/core/previews.js`), road markings
  (`engine/roads/marks.js`) and the plans for laying and erasing roads and rails (`engine/roads/plans.js`) are their own
  files now, unchanged. The READMEs are shorter and point here for the history.
- Checks: every example scene draws the same meshes and copies as in 0.40 from all three looks, the shadow pass is the
  same, an 8-minute long run with every set put down and undone kept memory and meshes level (0.26 ms a step), and
  scenes open as fast as in 0.40.
- Scene format and part contract: no changes.

## 0.40.0 — a lighter shadow pass, and a shop street

One more step on both tracks of the roadmap.

- **Far copies throw no shadow.** Copies that 0.39 draws rough (smaller than 8 pixels on the screen) no longer cast a
  shadow, and neither do parts drawn alone that small; their shadow would cover a few pixels at most.
- **Copies in the middle distance throw their shadow from a rough copy.** Copies drawn together that would cover less
  than 32 pixels (48 in light mode) are still drawn in full, but their shadow is drawn from the rough copy of their
  shape, which only the sun's shadow camera sees (layer 1). Clicking still finds the full copy.
- Measured with `viewCost().shadow` (new) at noon, triangles in the shadow pass: a 200 x 200 town 303,000 to 169,000
  from the whole ground, 304,000 to 220,000 half way in, 148,000 to 132,000 close to a street; a 400 x 400 town
  725,000 to 8,000 from the whole ground, 1.18 million to 661,000 half way in, 535,000 to 377,000 close to a street.
  About half the shadow work over both towns. The picture draws the same triangles as in 0.39; draw calls go up a
  little in big towns (for example 451 to 498 close to a street in the 400 x 400 town) because the middle band is one
  more mesh per piece.
- Seen from the whole ground, a big town now shows almost no shadows under trees and houses, the way games stop
  drawing shadows past a set distance; zoom in and they come back. Every example scene draws the same picture as
  before from all three looks, and its shadow pass is the same or lighter.
- **Shop street set.** The Sets chip has a ninth set: **Shop street** (14 x 10: shops with awnings, corner stores, a
  villa, a market stall and a bus stop on both sides of a road, with lamps, benches, a postbox and trees). Like the
  others it uses only checked parts, turns, goes down on empty land and goes away in one undo.
- An 8-minute long run with every set put down and undone each minute kept memory and meshes level (about 0.26 ms a
  step). Scenes open as fast as in 0.39.
- Scene format and part contract: no changes. `engine.viewCost()` also gives `shadow: { calls, copies, triangles }`
  for the sun's shadow pass, `drawStats()` gives `roughShadow` (copies whose shadow comes from a rough copy), and
  `engine.trimView()` gives `midPx`.

## 0.39.0 — lighter on a weak laptop, and a station square

One more step on both tracks of the roadmap.

- **What the camera cannot see is left out of the picture.** A part whose whole size would cover less than one and a
  half pixels on the screen is not drawn, and neither is one outside the view whose shadow could not fall into it.
  Close to a street in a 400 x 400 town of 14,000 parts, about 35,000 of the 64,000 copies drawn before are now left
  out. Nothing is taken out of the world: parts still work, move, react to weather and can be clicked when in view.
- **Far copies are drawn rough.** Copies drawn together (trees, houses, lamps) that would cover less than 8 pixels
  are drawn from a rough copy of their shape with fewer triangles. Up close nothing changes.
- Measured with the new `node tools/view-cost.mjs` (the picture pass, not counting shadows), triangles drawn in a
  400 x 400 town: the whole ground 2.07 million to 1.34 million, close to a street 2.06 million to 1.15 million; a
  200 x 200 town close to a street 553,000 to 340,000. In light mode the limits are 3 and 14 pixels, and the whole
  400 x 400 town drops to 1.25 million. Over all example scenes and both towns, 24 percent fewer triangles (32
  percent in light mode). Every example scene draws exactly the same as before from all three looks, because the
  sun's shadow already covers the whole of a small ground. Working out what to leave out takes about 2.5 ms when the
  camera moves in the 400 x 400 town, and the same about every half second while it stands still. Scenes open as fast as in 0.38.
- Flower heads and washing on the line are drawn only while the camera is close enough to see them.
- **Station square set.** The Sets chip has an eighth set: **Station square** (12 x 8: an old station, a bus stop,
  a market stall, a shop and a corner store, a phone booth, a postbox, benches, a tree and lamps along a road). Like
  the others it uses only checked parts, turns, goes down on empty land and goes away in one undo.
- An 8-minute long run with every set put down and undone each minute kept memory and meshes level (about 0.29 ms
  a step).
- Scene format and part contract: no changes. `createEngine(canvas, { trim: false })` or `engine.setTrim(false)`
  draws everything as before; `engine.trimView()` works out what to leave out now; `engine.viewCost()` gives the
  meshes, copies and triangles the picture would draw; `drawStats()` also gives `hidden` (copies left out) and `far`
  (copies drawn rough).

## 0.38.0 — big towns open fast again, and a fishing quay

One more step on both tracks of the roadmap.

- **Big towns open as fast as in 0.36.** 0.37 built every copy of a part once to see its shape, so a 942-part town
  took about 190 ms to open instead of about 130 ms. Now a kind that uses its random numbers (trees, some houses) and
  comes 32 times or more is drawn from the six look-alikes while the scene loads, as in 0.36, and each copy then takes
  its exact shape over the next pictures, a few at a time (at most 4 ms of each picture), or all at once at the first
  `step()`. The same town opens in about 100 ms again (railway town and 1980s city about the same as before); the
  refining after it takes about 70 to 100 ms in all, spread over the first pictures. Big towns can show look-alike
  trees for those first pictures; after that the picture is the same as in 0.37: every example scene still draws the
  same triangles in the same places and colors as with drawing together turned off, by day, at night in snow and in
  autumn rain, with the same mesh counts as 0.37.
- Working out whether two copies are the same is about twice as fast: each piece of text that goes into a shape is
  worked out once and remembered.
- Editing, moving or removing a copy that is still waiting for its exact shape works as before; a new scene drops
  the waiting list. An 8-minute long run with every set put down and undone each minute kept memory and meshes level
  (about 0.21 ms a step).
- **Fishing quay set.** The Sets chip has a seventh set: **Fishing quay** (10 x 7: a lighthouse, two fish markets,
  three net racks, four beach huts, benches and lamps). Like the others it uses only checked parts, turns, goes down
  on empty land and goes away in one undo.
- Scene format and part contract: no changes. `drawStats()` also gives `refining`, the copies still waiting for
  their exact shape.

## 0.37.0 — copies that come out the same drawn together, and a country farmstead

One more step on both tracks of the roadmap.

- **Copies that come out the same are drawn together.** Until now the engine drew copies of a part together only from
  32 copies on, and then as six look-alikes, so the 33rd lamp could look a little different from the one placed. Now
  the engine builds each copy once and, as soon as two copies come out exactly the same (the same pieces, places,
  colors and notes), draws them together from the build of one of them. The picture does not change: every example
  scene draws the same triangles in the same places and colors as with drawing together turned off, by day, at night
  in snow and in autumn rain. Example scenes draw 8 to 80 fewer meshes than in 0.36 (steam valley 367 to 287, demo 308
  to 228, 1980s city 312 to 248, railway town 400 to 350, small town 283 to 239, future city 337 to 294, harbor 328 to
  288, medieval village 302 to 264).
- Parts that use their random numbers (trees, some houses) are drawn together only where two copies happen to come
  out the same; a kind with four different copies and none alike goes back to the look-alikes from 32 copies, as
  before. Stone walls and fences are drawn together by the sides they join, and change group when a neighbor comes or
  goes. Editing, painting, moving, removing and undo work on such a copy exactly as before.
- A kind that builds without asking for any random number is built once; later copies join it without a build.
  Grounds with many random copies load a little slower (a 942-part town about 190 ms instead of about 130 ms) because
  each copy is built once to see its shape.
- **Country farmstead set.** The Sets chip has a sixth set: **Country farmstead** (10 x 7: two thatched houses, crock
  stands, a well, a pine, a tree and a hay cart behind a fence with a gate). Like the others it uses only checked
  parts, turns, goes down on empty land and goes away in one undo.
- Scene format and part contract: no changes. `createEngine(canvas, { exact: false })` turns the new drawing together
  off and keeps 0.36's look-alikes; `drawStats()` gives `exact`, the copies drawn together exactly.

## 0.36.0 — colors joined into corners for every part, fewer vehicle meshes, and a near-future block

One more step on both tracks of the roadmap.

- **Pieces that differ only in color are joined.** Until now the engine joined still pieces only when they shared a
  material, so a car's red body, black tyres and grey glass stayed three meshes. Now pieces whose materials come from
  the palette and differ only in color are joined into one mesh that carries each piece's color in its corners. This
  works for every part with no change to the part, and only for plain materials that never change (a material a part
  changes in place, a glowing one, a see-through one or one with a picture stays as it was). The picture is the same:
  every example scene draws the same triangles in the same colors, also in snow and rain. Busy scenes draw far fewer
  meshes than in 0.35: 1980s city 562 to 333, near-future city 564 to 400, seaside town 509 to 385, medieval village
  549 to 438, railway town 523 to 431, harbor 432 to 364, steam valley 618 to 506.
- **Vehicles in fewer meshes.** The same joining makes a car 5 meshes instead of 7, a bus 4 instead of 7, a steam
  train about 15 instead of about 31, and a commuter or diesel train 11 instead of 25 or 26. No new vehicle versions
  were needed, so scenes and packs are unchanged.
- **Painting fixed for the people of 0.35.** In 0.35 the Paint tool offered only white for `person-basic@2` and
  `child@2`, and painting it tinted the whole person. Painting now changes the colors in a mesh's corners, so these
  people (and joined parts) offer the same colors as before and paint exactly like `@1`.
- **Near-future block set.** The Sets chip has a fifth set: **Near-future block** (10 x 7: three glass towers of
  different heights, an unstaffed kiosk and two drone pads along the back, three EV chargers, two lamps, benches and
  a tree, and a wide road at the front). Like the others it uses only checked parts, turns, goes down on empty land
  and goes away in one undo.
- Scene format, part contract and engine calls: no changes. `createEngine(canvas, { merge: false })` still turns all
  joining off.

## 0.35.0 — people drawn with fewer meshes, and a 1980s alley

One more step on both tracks of the roadmap.

- **People in fewer meshes.** New versions of the person parts, `person-basic@2` and `child@2`, draw exactly the
  same person (the same triangles in the same colors, the same look settings, poses and things to hold) in 7 meshes
  instead of 14 and 15. Each moving piece (the body with its head and hair, each thigh, each shin with its shoe, each
  arm with its hand) is now one mesh that carries its colors in its corners, so pieces of different colors no longer
  need meshes of their own. The example scenes and every pack now use the new versions, and new people placed in the
  page are `@2`. Example scenes draw 60 to 100 fewer meshes than in 0.34 (harbor 528 to 432, railway town 589 to 523,
  seaside town 583 to 509, Joseon village and the others in between). The `@1` parts are frozen as they were, so
  older scenes still load and walk exactly as before.
- **1980s alley set.** The Sets chip has a fourth set: **1980s alley** (10 x 6: three brick villas and a corner store
  along the back with coal briquettes stacked by the walls, utility poles, a phone booth, a bench and a postbox along
  a lane at the front). Like the others it uses only checked parts, turns, goes down on empty land and goes away in
  one undo.
- Scene format, part contract and engine calls: no changes. A part may use one material with `vertexColors: true` and
  a color for each corner to draw several colors in one mesh (see the part contract).

## 0.34.0 — a market square, pieces joined inside moving groups, and a long-run check

One more step on both tracks of the roadmap.

- **Market square set.** The Sets chip has a third set: **Market square** (10 x 8: four timber houses and a small
  tower along the back, six market stalls round a well, a tree and a hay cart at the front). Like the others it uses
  only checked parts, turns, goes down on empty land and goes away in one undo.
- **Pieces joined inside the group that moves them.** In 0.33 a piece was joined only if it never moved at all, so a
  windmill's sails, a car's body parts and a person's arms and legs stayed as separate meshes. Now the engine also
  looks at each group a piece sits in: pieces that keep the same place and look inside a group, even while the group
  turns or walks, are joined inside that group and still move with it. Example scenes now draw 10 to 100 fewer meshes
  than in 0.33 (medieval village 568 to 466, seaside town 604 to 508, demo 365 to 316, Joseon village 348 to 316),
  again with exactly the same triangles in the same colors. A person still draws as about 14 meshes, because the
  checked person parts keep their legs and head in pieces that move or cast shadows differently; changing that needs
  new versions of those parts.
- **Long-run check.** `node --expose-gc tools/soak.mjs [scene] [--minutes N] [--edit]` runs a scene for N minutes of
  running time while turning the weather and seasons, and with `--edit` puts every set down, undoes, redoes and undoes
  it again once a minute on a second world. It prints the memory in use and the meshes every five minutes and says
  whether they stayed level. Railway town over 60 minutes: memory about 17 MB and meshes level once the first trains,
  weather and ground details have appeared.
- Scene format, part contract and engine calls: no changes. Parts need nothing new to be joined this way.

## 0.33.0 — architecture sets, and still pieces drawn together

The first step on both tracks of the roadmap.

- **Sets.** The Place tool has a new **Sets** chip. A set lays several parts and roads out together and puts them
  down at once: **Hanok yard** (9 x 8: a tiled hanok, a thatched house, sauce jars, a well and a pine inside a stone
  wall with a gate) and **Bus corner** (9 x 6: a house, a shop, a corner store, a bus stop, lamps, a bench, a postbox
  and a tree along a short road). A set turns like a part, goes down only on empty land, shows a green or red box
  under the pointer, and goes away in one undo. Each piece can be edited on its own afterwards.
- Set files (`sets/<name>/set.json`, listed in `sets/index.json`) name existing parts, their places and turns in the
  set's own cells, and straight roads, so adding a set needs no change to the engine. `node tools/check-set.mjs`
  checks a set in all four turns.
- **Still pieces drawn together.** A new profiler showed the engine's own work is small (under 0.4 ms a world step
  even on a 200 x 200 town) and that the cost is the number of meshes drawn: a railway town drew about 900. After a
  part is built, the engine now tries every signal it listens to and lets it run a little under each; pieces that
  never moved, hid or changed color are joined into one mesh per material. Vehicles are joined car by car and people
  with every pose tried, so wheels, sails, lights, arms and what people carry still move. Busy example scenes now
  draw about half as many meshes (railway town 890 to 581, medieval village 1362 to 568, Joseon village 914 to 348)
  with exactly the same triangles in the same colors. Loading takes a few hundredths of a second longer.
- Part contract: `meta.merge = false` keeps a part out of joining, `userData.keep = true` keeps one piece apart.
- Engine: `placeSet`, `setPlan`, `loadSet`, `showSetPreview`, `hideSetPreview` (codes `setNotEmpty`, `setOffGround`,
  `setHasMover`, `badSet`, `noSet`; `history.nextUndo` is `'set'`), `setProfile(on)` and `profile()`, and the
  option `createEngine(canvas, { merge: false })`. `node tools/profile.mjs` times every example scene and two big towns.
- Scene format: no new keys. A placed set is saved as ordinary parts and roads.

## 0.32.0 — signals, double track, bridges, and a steam railway

- **Signals.** Every rail junction now has a signal post beside the track (red and green lamps). The track from one
  junction to the next junction or the end of the line is one block. Before a train runs into a junction it looks at
  the blocks it could take: a block with a train coming the other way, or one promised to such a train, shows red. A
  train takes a free block first, follows a train going its way if it must, and otherwise stops at the red signal
  just before the junction and waits. A train that has waited a long time at red only turns back when the trains
  that hold it are stuck too, and a train never turns back into a stub too short to hold it.
- **Double track.** The Road tool has a new **Double rail** chip: drag along an existing straight rail and the engine
  lays a second line one cell to its side (right of the drag, else left) with links at both ends, so trains coming
  from opposite ends can pass each other there. It needs at least 3 cells along the rail and room beside it; it is one
  step to undo.
- **Bridges.** Rails may now cross water: both ends must be on land and the water stretch may be at most 8 cells. The
  track rises on a short ramp to a plank deck on piers with steel girders on both sides, and trains run over it.
  Boats keep out of rail cells. A rail that would end in water is still refused.
- New pack **Steam railway** (early 1900s) with three parts: a steam locomotive with a tender and 1 to 3 wooden or
  painted coaches (smoke puffs harder when it pulls away), an old wooden station with a side platform, a name board
  and lamps (people can sit on its bench; it is a train stop), and a water tower that drips in the rain and holds
  snow in winter. A new example, **Steam valley**, has a line across a river bridge, a passing loop, the old
  station, a village and two steam trains on an autumn morning.
- Scene format: no new keys. A double track is saved as ordinary rails.
- Engine: `addDoubleRail(a, b)` (codes `doubleShort`, `doubleNoRoom`), `signalsState()` (each signal's place, heading
  and whether it is green), `bridges`, `trackHeightAt(x, z)`. `addRail` now refuses with `railOnWater` only when a
  rail ends in water or crosses more than 8 cells of it.

## 0.31.0 — trains and rails, and a lighter picture on laptops

- **Rails.** The Road tool has a new **Rail** chip: tap a start and an end point to lay a straight track one cell wide
  (gravel bed, sleepers and two steel rails) through the cell centers. Rails join at corners and junctions, can cross a
  road at a right angle (a **level crossing** with gates and blinking lamps appears there by itself) but cannot run
  along one, and cannot go into water. Parts cannot stand on rails. Erase takes one rail cell or the whole rail, and
  laying and erasing rails are undone like roads. The sea takes away rails it covers.
- **Trains.** A mover with `travel: 'rail'` runs on the rails as a line of cars that bend through corners one after
  another. It slows for corners, keeps clear of other trains, waits at the end of the line and turns back, and at a
  junction usually goes straight on. When a train comes near a level crossing the gates come down and cars wait;
  a train waits too if a car is still standing on the crossing. People cross the rails like a road and keep out of
  a train's way.
- **Stations.** A static part with `railStop: true` is a station: a train that passes beside it stops with its middle
  at the platform for four seconds. People can sit and wait on the platform.
- New pack **Railway** with three parts: an electric commuter train (2 to 4 cars, four stripe colors, a pantograph,
  lit windows at night), a diesel train (a locomotive pulling 1 to 3 coaches, four colors, a puff of smoke) and an
  island station with a roof (benches, lamps at night, snow on the roof in winter). The pack also lists lamps,
  benches, cars, the bus, houses, the shop, trees, people and children. A new example, **Railway town**, has a loop
  of track around a small town, two stations, four level crossings and two trains on an autumn morning.
- **Lighter on laptops.** The shadow map, the second pass over the whole world and the biggest cost on built-in
  graphics, is no longer redrawn on every picture: light mode redraws it every other picture, and a still world (no
  vehicles, people or trains, clock stopped) every fourth; any edit redraws it at once and video frames always do.
  Light mode also draws half the raindrops and snowflakes. With no saved choice, a computer that reports 4 GB of
  memory or less, or two cores or fewer, starts in light mode, and the speed check that turns light mode on now runs
  after every scene that opens (not only the first) and starts at 40 ms a picture instead of 45.
- Scene format: `ground.rails` is a list of `{ "from": [x, z], "to": [x, z] }`, along x or z only, up to 48. Older
  engines ignore it. A scene with no rails saves no `rails` key.
- Engine: `addRail(a, b)`, `removeRailAt(cell, mode)`, `rails`, `railNetwork`, `crossingsState()`,
  `trainsState()` and `stationStops`. New reason codes: `onRail`, `needRail`, `badRail`, `railOnWater`, `railBlocked`,
  `railAlongRoad`, `roadAlongRail` and `maxRails`. The validator accepts `travel: 'rail'` (footprint 1 wide and 2 to
  12 long) and `railStop` on static parts.

## 0.30.0 — a seaside town, a near-future city and painting placed parts

- New pack **Seaside town** with five parts: a lighthouse (2 x 2; red, black or blue stripes; after dark and in fog or
  rain its lamp glows and two beams sweep around), a fish market (2 x 2; open 5:00 to 14:00 with fish, crabs and squid
  on ice, blue tarps when closed, bulbs after dark; people shop here), a beach hut on stilts (people live here), a squid
  drying rack (squid or nets that sway in the wind; the squid come in when it rains or snows) and a squid boat that
  sails the water with a string of lamp bulbs that glow at night and in fog. The pack also lists the fishing pier,
  pines, fences, houses, the shop, lamps, benches, the boat, the truck, people and children. A new example,
  **Seaside town**, has a harbor with markets, three piers, a lighthouse on the point and boats out at sea before dawn.
- New pack **Near-future city** with five parts: a glass tower (3 to 8 floors, three glass tints, lit floors at night,
  a roof garden, solar panels and a blinking beacon; people live here), a driverless shuttle (drives the roads with
  light strips and a turning sensor on top), an EV charger (its ring of light breathes after dark), a drone pad (a
  delivery drone lifts off, hovers and lands again every 20 seconds, and stays down in rain or fog) and an unstaffed
  shop (2 x 1; a lit glass front; people shop here). The pack also lists traffic lights, the bus stop, lamps, trees,
  benches, cars, the bus, the school, people and children. A new example, **Near-future city**, has two avenues of
  towers with shuttles, chargers and drone pads in the evening.
- **Paint a placed part**: the Edit tool shows a row of the part's colors (its biggest surfaces first, up to six).
  Tap one, pick a new color, and that color changes everywhere on that part, on vehicles too. **Original colors** puts
  them back. Painting is undone and redone like any other change, copies keep their paint, and saved scenes and share
  links carry it. Lights, glass and snow are not offered, so day, night and the seasons look as before.
- Scene format: a placed part or vehicle may have `params.colors`, a map from a `#rrggbb` color to a new one (at most
  12). Older engines ignore it. Painted copies are drawn one by one, not batched.
- Engine: `engine.paintSlots(target)` lists the colors that can be painted, `engine.describe(target).colors` gives the
  paint, and `engine.edit(target, { params: { colors } })` paints (`colors: null` takes the paint off). The palette has
  `isShared(material)`.

## 0.29.0 — a medieval village, a tidier panel, camera feel and light mode

- New pack **Medieval village** with six parts: a timber-framed house (1 or 2 floors, red tile, straw or slate roof;
  people live here), a round castle tower (open battlements with a plain flag, or a pointed slate roof; the flag that flaps harder in rain and snow),
  a windmill (3 x 2; its cream or red sails turn faster in wind and rain and slowly in fog), a market stall (open 7:00 to 19:00, goods
  out while open and a cover while closed; people shop here), a well and a hay cart. Windows and arrow slits glow after
  dark, and snow settles on roofs in winter. The pack also lists the stone wall, fences and gate, trees, bench, boat,
  people and children. A new example, **Medieval village**, has a walled town with houses, stalls, a well, the windmill
  and a pond.
- The example list is split into **Today** and **Other times**.
- The tools sit in two rows of four, and keys **1** to **8** pick them when the scene has the focus.
- **Recent** at the front of the part packs shows the last eight parts you placed, kept in this browser.
- Camera feel: the wheel zooms toward the pointer, right-drag slides along the ground instead of up and down, turning
  and zooming are a little calmer, and the view can no longer drift off the edge of the board or below the ground.
- **Light mode** (in Ground and examples) draws at a pixel ratio of 1, uses a smaller shadow map and draws every other
  frame, for slow laptops. If nothing is saved and the first seconds run slowly (over about 45 ms a picture), the page
  turns it on by itself once and says so; the checkbox turns it off again and the choice is kept.
- Engine: `engine.setLight(on)`, `engine.light`, `engine.frameMs()` (median time of the last pictures) and
  `CAMERA_FEEL` for the camera's damping and speeds. The sky has `setShadowMapSize(n)`.

## 0.28.0 — grounds up to 400 x 400

- Grounds go up to 400 x 400 cells (were 200 x 200). Bigger sizes in a scene file are cut to 400; the scene format does
  not change. The size boxes and their hint say so, with a note that over 200 can be slow on a phone.
- Swaying forests are much cheaper to draw: copies drawn together are now placed in one tight loop straight into the
  instance buffer. In the CPU timing (`tools/bench-size.mjs`, no GPU), a step and a picture went from about 2.7 ms to
  0.8 ms on a 200 x 200 test city with 3,400 parts, and from about 16.4 ms to 2.1 ms on 400 x 400 with 11,600 parts.
  The copies land exactly where they did before.
- The ground's season change on a big ground no longer makes new buffers every picture, and on grounds over 200 x 200
  it repaints 20 times a second during the 1.2 seconds of the change (about 5.8 ms to 1.1 ms a picture at 400 x 400).
- Shadows on grounds over 120 cells across follow the view: the sun's shadow covers a square around what the camera
  looks at, which shrinks as the camera comes closer, changes size in steps and snaps to the shadow map's pixels, so
  shadows stay sharp and steady up close. Zoomed out, the whole ground is covered as before. Small grounds are unchanged.
  Video recording does the same from each shot's camera.
- `tools/bench-size.mjs` times 300 x 300 and 400 x 400 too.

## 0.27.0 — more things to carry, and a Windows launcher

- People carry more: now and then flowers instead of a shopping bag, often a fish home after a full spell at the pier,
  and in rain and snow most of them open an umbrella (not in fog), each in one of six colors. Which one, and who owns an
  umbrella, comes from the person's id, so every day goes exactly as before; only what is drawn changes.
- Person parts stay as they are (they are frozen): the engine draws the flowers, the fish and the umbrella itself, in
  the right hand when a part names its arms in `obj.userData.arms`. `peopleState()` has `umbrella`.
- Part contract: `state.carry` can also be `'flowers'` or `'fish'`; a part draws nothing in the hand for a carry it
  does not know.
- `start-windows.bat`: double-click it on Windows to start a local server (Python, or `npx serve` when there is no
  Python) and open the engine in Chrome or the default browser. Plain messages when neither is installed, a free port
  from 8765 up, and nothing installed or changed. Not yet tried on a real Windows computer.
- `tools/serve.py`: the small server it starts, for this computer only, always sending JavaScript as JavaScript (some
  Windows computers tell Python a wrong type for `.js`, and the browser then will not run the engine) and never cached.
- The README explains the launcher and what its messages mean, in English and Korean.

## 0.26.0 — fishing at the harbor

- New part: `fishing-pier@1` (today's town, 낚시 부두), a small wooden pier with rails, two fish crates to sit on, rods
  whose floats bob on the water and a lantern that lights up in the evening.
- On dry days between 6:00 and 19:00 people walk out onto a pier, sit and fish for a while, then go about their day.
  When rain or snow starts they stop and head home. Scenes without a pier choose exactly as before.
- A pier goes at the water's edge with its front over the water. If it faces the land, Place turns it toward the
  water. Moving, copying, rows and changes to the land follow the same rule; drying up the sea under a pier removes it.
- Part contract: a static part at least two cells deep can say `shore: true`, and a static part can offer `'fish'` in
  `does`. `shore` goes in the manifest.
- The harbor example has two piers.
- Turning the view on a computer is easier to find: camera buttons at the bottom left (turn, look from higher or lower,
  zoom, back to the whole view), the arrow keys, + and −, and Home, and a sideways two-finger swipe on a touchpad.
  A short note shows the mouse controls (left-drag turns, right-drag moves, wheel zooms) until the view is turned by
  hand or the note is closed. Phones and tablets work as before.
- The README has a step-by-step guide for people new to GitHub: getting the files (git clone or Download ZIP), starting
  a local server on Windows or a Mac, the example scene links, why double-clicking index.html does not work, getting a
  newer version and what to do about gray boxes. In English and Korean.
- The scene format does not change.

## 0.25.0 — children who walk to school

- New parts: `school@1` (today's town, 학교), a two-storey school with a clock tower whose hands follow the clock, a
  plain flag and rows of windows that light up early and late on dark days; and `child@1` (today's town, 아이), a
  smaller person with the same look choices, a backpack and a yellow cap for hat 1.
- In the morning each child walks to the nearest school, goes in, and comes out between 14:00 and 16:00, then goes
  about like others. Children post no letters and take no bus. Grown-ups never go to school.
- Part contract: a person can say `age: 'child'`, and a static part can offer `'school'` in `does`. `age` goes in the
  manifest.
- Parts now work however the folder was copied. Git on Windows often turns line endings into `\r\n`, which changed every
  part's fingerprint so all of them showed as gray boxes. Line endings now count as `\n` when a part is checked, and
  the repository's `.gitattributes` keeps them as `\n`. A clone made before this works again after a pull.
- When a part in the scene fails its checks, a note at the top of the page says how many, which ones, and why.
- Released parts whose file matches their manifest get 3000 ms for the time check when a page opens them, so a slow
  computer does not turn them into gray boxes. New and pasted parts still get 500 ms.
- Opening `index.html` straight from the folder shows how to start a local server instead of a blank page.
- The scene format does not change.

## 0.24.0 — gates

- New parts: `wall-gate@1` (Joseon village, 대문), a gate with stone piers, wooden posts, a small tile roof and two
  wooden doors, and `fence-gate@1` (today's town, 울타리 문), a two-leaf picket gate, white or plain wood.
- A gate joins the walls or fences beside it, like a wall does: put one in a run and the run meets it from both
  sides. It stands across the run, so a gate in a run along z turns to fit by itself. The doors open toward the
  gate's front; turn it to open the other way.
- Doors open by day (7:00 to 20:00) and shut at night. The `open` setting can keep them always open or always shut.
- People walk through gates, never through walls or fences.
- Part contract: a 1×1 static part can say `walkThrough: true` so people may walk through its cell. It goes in the
  manifest.
- The scene format does not change.

## 0.23.0 — walls that join

- Walls and fences now meet the ones next to them. Put them side by side, one at a time or **In a row**, and they join
  into one wall; where two runs meet they turn the corner, and three or four make a T or a cross. Take one away, move
  it or undo, and the ones beside it change to match.
- New parts: `stone-wall@2` (Joseon village, 돌담), bare or with a small tiled cap, and `fence@1` (today's town, 울타리), a
  low picket fence, white or plain wood. Both are 1×1 and have snow on top in winter. `stone-wall@1` stays as it was,
  so old scenes look the same; it does not join.
- Part contract: a 1×1 static part can say `joins: '<group>'` in its meta. The engine then tells `build` which of the
  four sides touch a part of the same group, as `ctx.joins = { px, nx, pz, nz }` in the part's own turned frame. The
  check builds a joining part for all 16 mixes of sides as well. `joins` goes in the manifest.
- Engine API: `describe(target)` gives `joins: { group, sides }` for a joining part (`sides` like `['+x', '-z']`, on the
  ground's grid).
- Joins are worked out from the cells, never saved: the scene format, the edit log and undo do not change.

## 0.22.0 — rows

- The Place tool has **One** and **In a row**. In a row, tap where the row starts and where it ends: the picked part is
  placed again and again along the line, side by side along its longer direction, with the settings and turn you
  chose. **Gap** leaves 1 to 3 empty cells between copies. With a mouse, green and red boxes show the row before the
  second tap; a spot that is taken, on a road or in the sea is skipped and counted. Esc cancels a started row.
- One undo takes the whole row away, and redo brings it back with the same ids.
- Vehicles and people are still placed one at a time. A row holds 200 copies at most.
- Engine API: `placeRow(ref, a, b, params, rotate, { gap })` gives `{ ok, placed, skipped, ids }`; `rowPlan(...)` gives
  the spots and whether each is free; `showRowPreview(...)` and `hideRowPreview()`. `history.nextUndo` can now be
  `'row'`. Each copy is kept in the edit log as a plain placing, so replays need no new op.
- The scene format does not change.

## 0.21.0 — copy and paste

- The Edit card has a **Copy** button. Press it, then tap the ground: each tap places one more of the picked part or
  vehicle, with the same settings and turn (with a mouse, the spot shows in green or red first). Press it again
  (**Stop pasting**), press Esc or press **Done** to stop.
- Keys: with the Edit tool and something picked, Ctrl+C copies it; Ctrl+V starts pasting what was copied last (it opens
  the Edit tool if needed). Cmd on a Mac. The copy stays until you copy something else, so you can paste it later.
- A copy is a plain new placing: it gets its own id, undo takes it away, and it is kept in the edit log, so replays
  rebuild it with no new op.
- Engine API: `copyOf(target)` gives `{ kind, part, params, rotate }` for a placed part or vehicle (or `null`), and
  `paste(copy, cell)` places it centered on a cell. A paste with nothing copied fails with code `nothingCopied`.
- The scene format does not change.

## 0.20.0 — undo for the land

- Undo and redo now also cover raising and lowering hills, **Flatten**, drawing and erasing roads, adding and removing
  mountains, the sea and painted water. Parts, vehicles and land changes share one history, in the order they were made.
- When a land change took something away (a part under new water or sea, a car or bus whose road was cut), undoing it
  puts the land back first and then brings those things back with their settings and ids. Redo takes them away again.
- The land no longer starts the history over; only opening or making a scene does.
- Engine API: `setLand({ hills, terrain, roads })` sets the whole land at once, with the same rules as any terrain
  change (parts in water and roads into water go, vehicles move to the nearest road). `history.nextUndo` can now be
  `'land'`. Undoing or redoing a land change is kept in the edit log as `land`, so replays rebuild it; replays that use
  it need engine 0.20.
- The scene format does not change.

## 0.19.0 — undo and redo

- Two arrows in the panel's header undo and redo placing, erasing, changing and moving parts and vehicles, one step at
  a time (up to 100 steps). Ctrl+Z undoes, Ctrl+Shift+Z or Ctrl+Y redoes (Cmd on a Mac); the keys are left alone while
  you type in a text box. A short note says what was undone or redone. A new action after an undo clears what could
  be redone.
- An erased part comes back in the same cells, turned the same way, with its settings and id. An erased vehicle comes
  back where it was when it was erased.
- Changing the land, roads or water, and opening or making a scene, starts the history over, so undo never skips past
  those changes. Season, weather and the clock are not part of the history.
- Engine API: `undo()` and `redo()` (they run one after another even if pressed quickly) and `history` with
  `canUndo`, `canRedo`, `nextUndo`, `nextRedo`, `size`, `clear()` and `onChange(fn)`. Each undo or redo is done
  through the ordinary place, remove and edit calls, so the edit log keeps those and replays rebuild the same world.
- The scene format and the replay format do not change.

## 0.18.0 — moving placed parts

- The Edit tool's card has **Move**. Press it, then tap the ground where the part should go: it lands centered on that
  spot, as when placing, and keeps its id, settings and turn. With a mouse, the spot shows in green or red first. A
  spot that is taken, off the ground, on a road or in the sea is refused and the part stays where it was. Press
  **Stop moving** to give up. Vehicles are not moved this way; they keep driving, sailing or flying their own way.
- Engine API: `edit(target, { to: { gx, gz } })` or `edit(target, { at: [x, z] })` moves a part; the result gives the
  new corner cell. A move is kept in the edit log with its corner cell, so replays rebuild it. An edit that changes
  nothing is not logged. `showPreview(ref, g, rotate, ignoreId)` counts the moving part's own cells as free.
- The scene format does not change.

## 0.17.0 — editing placed parts

- A new **Edit** tool. Tap a part or a vehicle to select it; a yellow box shows around it (and follows a vehicle as it
  moves). A card lists every setting the part's `meta.params` offers, as chips for whole numbers and a slider for the
  rest, with names such as floors, roof, color and height in English and Korean; a change is built at once.
- **Turn 90°** turns a placed part around the middle of its cells. If the turned part would not fit (another part, a
  road, water or the edge), it stays as it was. Vehicles keep their way and only change their look.
- **Remove it** erases the selected thing, and **Done** lets it go.
- Engine API: `thingAt(x, y)` finds the part or vehicle under a screen point, `describe(target)` gives its part, settings,
  values and turn, `edit(target, { params, rotate })` changes it in place and keeps its id, and `select(target)` shows
  the box (`selected` reads it back). Edits are kept in the edit log as `edit`, so replays rebuild them.
- The scene format does not change.

## 0.16.0 — a cleaner panel and a part picker with pictures

- The panel is laid out again. Its header holds the title, the language button and, on a computer, an arrow that folds
  the lower sections away. The clock, the seven tools (now with icons) and the chosen tool's settings, in a card of
  their own, stay at the top. Season and weather, ground and examples, video and sharing, part checks and the scene
  file are folding sections below; the panel remembers which ones you left open.
- Place shows each part as a card with a small picture, its name and its size in cells. Pictures are drawn once per
  part in a small canvas of their own, at noon on a clear summer day, after the picker is first opened; without WebGL
  the card shows the part's first letter.
- A search box finds a part in every pack at once by its English or Korean name. Esc clears it.
- `engine.buildAlone(ref, params)` builds one part on its own at noon in summer, without adding it to the scene.
- Warmer colors (ivory and sage in light, slate and soft green in dark) and clearer focus outlines.
- The scene format does not change.

## 0.15.0 — 1980s city pack

- A third pack, **1980s city** (`packs/eighties`), with six new parts, all frozen with manifests:
  `villa@1` (2×2 red-brick row house of 2 or 3 floors with a flat roof, water tank, balconies and an entrance lamp;
  people live here), `corner-store@1` (2×1 store open 7:00 to 23:00 with a rolling shutter when closed; people shop
  here), `phone-booth@1`, `utility-pole@1` (optional transformer and street light), `briquette-stack@1` (coal
  briquettes under a lean-to) and `retro-car@1` (a boxy 1980s sedan, mover, no brand). Every one reacts to the
  season and weather; the lit ones also to the time of day. The pack also lists the bus, truck, traffic light,
  bus stop, post box, tree and person.
- `scenes/city-1980s.scene.json`: a 32×24 street of the 1980s on a winter evening, with 41 parts and 15 movers.
- The scene format does not change.

## 0.14.0 — part packs and parts made in the page

- Part packs (`packs/index.json`, `packs/<name>/pack.json`, format `diorama-pack` version 1, `engine/core/pack.js`):
  a pack has a title and an about line in English and Korean, style notes for AI requests and a list of parts with
  their names. Two packs ship: **Today's town** (the 14 parts so far) and **Joseon village**.
- Joseon village parts, all frozen with manifests: `hanok@1` (3×3 tiled-roof house with upturned eaves, paper doors that
  glow after dark, a smoking side chimney, snow on the roof), `choga@1` (2×2 thatched house), `stone-wall@1` (1×1, bare or
  with a tiled cap), `jangdokdae@1` (2×1 crock terrace, 3 to 6 crocks) and `pine-tree@1` (2×2 bent pine). Each reacts to
  season and weather; the houses also to the time of day.
- `scenes/joseon-village.scene.json`: a 32×24 village on an autumn evening with 51 parts, hills and a stream.
- The Place tool picks a pack first, then a part, and shows the pack's about line. Part names come from the packs.
- Parts made in the page: **My parts**, **+ Make a part with AI** builds a request from `prompts/part-request.md`, the
  part you describe and the style of a pack, and copies it. Paste the AI's code back, **Check** it with the same
  validator and **Add to my parts**. Such parts are named `my-<name>@<version>`, kept in this browser (up to 16, 60,000
  characters each) and run from a `data:` module address.
- Scene format 0.8 adds `custom`: the code of every `my-` part the scene uses, so a shared scene opens anywhere.
  Code that came with a scene and is not already one of your parts is held back: those parts are gray boxes and a bar
  offers to show the code, run it (and keep it) or leave it. Older scenes open as before.
- More words the static check refuses: `constructor`, `prototype`, `__proto__`, `getPrototypeOf`, `setPrototypeOf`,
  `Reflect`, `Proxy`, `WebAssembly`, `Worker`, `opener`, `frames`, `cookie` and `with (`.
- Engine API: `partMeta(ref)`, `checkSource(src)`, `addSource(ref, src)`, `removeSource(ref)`, `trustSource(refs)`,
  `heldSources()` and `sources()`.

## 0.13.0 — bigger grounds

- Grounds go up to 200 x 200 cells (were 120 x 120). Bigger sizes in a scene file are cut to 200.
- Repeated parts are drawn together (`engine/core/batch.js`). Once a scene holds 32 copies of the same part with the
  same settings, the engine builds six look-alike variants of that part and draws every copy from them, one
  InstancedMesh per piece. Each copy takes the variant its id picks, so a scene always looks the same. The variants
  still get `react` and `tick`, so seasons, weather, lights and swaying keep working. A forest of 3,000 trees went from
  about 22,000 meshes to about 500 in the test city. Movers, parts with `pose` and parts that listen to `traffic` are
  never batched. If a variant throws, the copies of that kind are drawn one by one again.
- The scene file does not change: batching is only how copies are drawn.
- `drawStats()` says how many parts are drawn one by one, how many are drawn together and how many meshes the next
  picture has. `createEngine(canvas, { batch: false })` turns batching off.
- `tools/bench-size.mjs` times loading, stepping and getting a picture ready on big grounds (CPU only).

## 0.12.0 — video and sharing

- Video scripts (`engine/video/script.js`): a JSON file with a size (480x270 to 1920x1080, upright and square too),
  12 to 60 frames a second, up to 120 seconds, starting settings, camera shots and cues. Cameras: `orbit`, `top`,
  `fly`, `fixed` and `follow` (chases a mover or a person by id, smoothed, never below the ground). Shots can ease and
  blend from the previous one. Cues change the clock, speed, season, weather and its strength at a set second.
  `checkScript` checks a script against the scene and says what is wrong, field by field.
- Recording: the engine runs the world itself, one frame at a time at its fixed step, and reads each picture
  (`beginCapture`), so the same scene and script give the same world in every frame on any machine. Cues go through
  the engine's own edits. Afterwards the scene is put back by replaying it to where it was.
- WebM: the browser's VideoEncoder (VP9, or VP8) and a small WebM writer with a seek table and cue points. Browsers
  without VideoEncoder record in real time with MediaRecorder.
- GIF: a small encoder with a 256-color palette per frame (median cut); at most 30 seconds, 800 pixels on the long side
  and 15 frames a second.
- Building timelapse: `source: "replay"` replays the edits made since the scene was opened, spread over the video.
  The engine has `replaySession(log)` for this; `replay(log)` uses it too.
- Share links: **Copy share link** packs the scene and the camera (deflate, base64url) after `#s=`; opening such a link
  opens the scene from that view. Links that unpack to more than 4 MB are turned away.
- The panel has a Video and sharing section: ready-made scripts (tour, follow, day to night, timelapse), a script box
  that is checked as you type, WebM or GIF, Record with progress and Stop, Add this view, Copy AI prompt and a preview
  with Save file. `prompts/video-script.md` is the request to give an AI.
- `engine.view()`, `setView({ pos, look, fov })`, `track(id)`, `beginCapture({ width, height })`, `replaySession(log)`
  and `recording`.

## 0.11.0 — people and destinations

- People: `person-basic@1`, a walker (`travel: 'foot'`) whose look is six params (skin, hair, hair style, top, bottom,
  hat). Its hips and knees bend, so the same figure walks, stands, sits and posts a letter, and it can hold a letter
  or a shopping bag. Parts may now export `pose(obj, state)` for this.
- Each person has a home (the nearest house) and a day: they get up between 6:30 and 9, go to the shop and come back
  with a bag, sit on benches, take a letter to the post box, wait at bus stops and ride the bus to another stop, and
  go home between 17:00 and 21:30. Rain, snow and fog keep more of them in, and nobody sits out in the rain.
  With a fast clock they set off for home early enough to get there. Up to 60 people.
- Walking: a path over open ground (8 directions, no corner cutting) that prefers crosswalks to the open road and goes
  around water and parts. People wait at the curb while a vehicle is close, and stop short of a moving vehicle.
  Every road vehicle stops for a person on the road ahead or level with it, including in the crossing box.
- Buses stop where people wait or riders want to get off, wait 3 seconds with the doors open, take up to 12 riders
  and let them off at another stop (after a long ride, at any stop). Removing a bus lets its riders off on open ground;
  removing a bench, stop or shop sends the people using it elsewhere.
- `shop-basic@1`: a corner shop with a striped awning, a blank sign and a window that lights up in opening hours
  after dark. Parts say what people can do at them with `meta.does` (home, sit, wait, shop, post); the validator
  checks the list, and the manifest includes it.
- The panel has Person and Shop parts and a person designer: pick each part of the look or a random one, save up to 12
  looks in the browser and place them again.
- The harbor example has a shop, a second bus stop and twelve people.
- `engine.peopleCount`, `peopleState()`, `busState()`, `placesState()` and `walkable(x, z)`. `moverCount` and
  `moversState()` still list vehicles, boats and planes only.
- Scene format 0.7: people keep `home`. Files from 0.2 to 0.6 still open.

## 0.10.0 — detailed parts and auto details

- Auto details: the engine reads the world and adds small things by itself. Puddles on roads, paths and grass by a road
  when it rains (stronger rain, deeper puddles); snow banks along roads in winter or heavy snow; short piers where land
  meets water that stays open for 3 cells; flower beds beside houses (flowers in spring and summer); and washing lines
  between two houses that face each other across 1 to 3 free cells (only by day and in dry weather).
  Details are only for looks: they take no cells, are not saved, and never change how anything moves. Each one comes
  from a hash of the scene seed and its cell, so the same scene always gets the same details and an edit only changes
  the details next to it. Piers stay inside the first water cell, where ships do not sail.
- `engine.setDetails(on)`, `engine.detailsState()` and `engine.detailsPlan()`; a **Details** switch in the panel and `?details=0`.
- New parts: `house-basic@2` (a brick chimney that smokes in winter, in snow and on autumn evenings, a door step,
  a porch light and window sills; `@1` stays as it was), `bench@1`, `postbox@1`, `bus-stop@1` and the mover
  `truck-basic@1` (a generic box truck). None has a brand, logo or lettering. The panel's House button now places `@2`.
- New example `harbor`: a main street along the sea with chimneys, a bus stop, a bench, a post box, trucks and boats.
- New tests (9): details are the same every time, switching them off changes nothing in the world, they make way for
  parts and follow new roads, an edit only changes nearby details, piers and washing lines are where they should be,
  they show with the season, weather and time, limits on a big board, and the chimney smoke stays under its height limit.
  The example scene test now also runs the harbor for three minutes.

## 0.9.0 — foundation

- Fixed time step: the world now moves in steps of 1/60 simulated second (at most 8 per frame), whatever the screen's
  frame rate. Buses, cars, boats and planes are drawn between their last two steps, so motion stays smooth.
  Part `tick` runs once per step with simulated time. `engine.step(n)` runs n steps at once.
- Separate random streams: weather, each mover and the shared mover choices each draw from their own stream made from
  the scene seed, so adding a plane no longer changes how the cars drive. New ids are numbered (`house-basic-3`), not timed.
- Replays: every edit made through the engine (placing, erasing, roads, hills, terrain, sea, water, time, season,
  weather, play and speed) is logged with its step. `engine.replayLog()` gives the log and `engine.replay(log, { toStep })`
  rebuilds the same world step for step. The panel can copy a replay and open one from the scene box.
- Manifests: `tools/freeze-parts.mjs` writes `manifest.json` beside each released part (sha256, kind, footprint, height,
  travel, speed, budget, signals, params). The validator refuses a part whose file differs from its manifest before
  running any of its code, and adds a `manifest` check. `--check` also finds missing or stale manifests.
- Pins: scene format 0.6 adds `pins`, each part's sha256, written on save. A part whose file differs from its pin
  becomes a gray box (a mover is left out), and the pin is kept on save. Scenes 0.2 to 0.5 still open.
- Planes no longer leave the board: they look ahead, turn back early with a tighter bank and keep 6 cells from the edge.
- Boats no longer get stuck at a shore after dodging another boat: they find a new way from where they are.
- New tests (8): the time step at 30, 60, 75 and 144 fps, step(900) against 900 single steps, separate streams,
  numbered ids, a replay round trip, a partial and a broken replay, manifests and pins.

## 0.8.0 — smooth cars

- Buses and cars now change speed with the Intelligent Driver Model (IDM), still without a physics engine:
  they ease up to their cruising speed, keep a gap that grows with speed, and brake smoothly behind each other.
  A red light's stop line and a taken crossing count as a car standing still, so stops start early and gently.
- Turns: movers slow down before a turn (looking one road ahead), drive through the crossing on a curve,
  and turn around at a dead end on a loop. The body dips a little when braking, lifts when pulling away and leans in turns.
- A mover that is already too close to stop comfortably keeps going when the light turns yellow, and claims the crossing.
  A mover enters a crossing only when it is free and there is room to leave it, so queues never block a crossing.
- Each mover gets a small, fixed temperament from its id: calmer drivers keep longer gaps and pull away more gently.
- New part `car-basic@1`: a small generic car (sedan or hatchback, six colors, no brand or logo),
  with head and tail lights at night and in rain or fog. The `small-town` example now has six cars.
- New tests for driving: braking and pulling away stay within limits, nothing jumps between frames,
  movers slow down in turns and still reach cruising speed on straights, and the same scene drives the same way every time.
- `moversState()` also reports each mover's acceleration (`a`).

## 0.7.0 — boats and planes

- Movers now say where they go with `travel`: `'road'` (the default, buses), `'water'` or `'air'`.
- Boats sail over the sea and painted water. Each one picks a far point of open water, finds a way there over the water
  cells and steers along it. Boats keep off the shore, keep to the right when they meet, follow at a distance,
  and the later one turns back when two cannot pass in a narrow channel. They rock gently on the water.
- Planes fly over the board at their own height above the highest ground, two planes never at the same height,
  climb over mountains, bank into turns and stay over the board.
- New parts `boat-basic@1` (fishing boat or sailboat, lamp at night, `draft` sets how deep it sits) and
  `plane-basic@1` (propeller plane with a spinning propeller, wingtip lights and a blinking tail light).
- A boat can only go on water (`code: "needWater"`). When water goes away, boats move to water close by
  or are removed, and the panel counts them. Planes stay.
- Movers can have `tick` too. The `island` example now has three boats and a plane.
- `npm test` now also checks boats and planes: boats stay on water and keep apart, a boat in a pond stays in it,
  planes stay over the board and above the ground, the same scene moves the same way every time, saving and loading.
- The scene format stays 0.5: boats and planes are ordinary `movers` entries.

## 0.6.0 — terrain

- Mountains from a few numbers (peaks, height, spread). Each tap adds one more, up to 16, and each keeps its own seed,
  so adding or removing one never reshapes the others.
- A sea on one edge, or all around for an island, with a wavy shoreline, a sand beach and a seabed under see-through water.
  Rock and snow on high peaks. The ground's sides follow the land down to the seabed.
- Water you put down yourself, a cell at a time (1×1, 2×2 or 3×3), for ponds and rivers. Parts and roads stay dry.
- New **Land** tool (add or remove mountains, remove all, sea) and **Water** tool (add or remove water) in the panel.
- Parts, roads and hills cannot go in water (`code: "onWater"`). A sea removes what it covers and says how many.
- New example scene `island`: snowy peaks, a beach all around, a village on a road loop, a pond and two buses.
- New `sand` ground tile. New calls for your own pages: `addMountain`, `removeMountainAt`, `clearMountains`,
  `setSea`, `paintWater` and `setTerrain`.
- Scene format 0.5 adds `ground.terrain`. Scenes from 0.2 to 0.4 open unchanged.
- `npm test` now also checks terrain: same seed, same land; the sea on every side; building in water refused;
  adding and removing mountains; painting and drying water; terrain saved and loaded back; old scenes still open.

## 0.5.0 — first public release

- English is now the main language: README, docs, prompts, code comments, check output and engine messages.
  Korean lives in separate files (`README.ko.md`, `docs/*.ko.md`, `prompts/*.ko.md`).
- The page switches between English and Korean (button, `?lang=`, or the browser's language).
- New example scene `small-town`: ring road, crossing with traffic lights, houses, trees, lamps, a hill, a pond and four buses.
  Pick it from the panel's example list or open `?scene=small-town`.
- Usage guide `docs/usage.md`: running the page, the panel, URL options, the scene format, adding parts, embedding.
- The built-in parts are frozen at `@1` (`parts/frozen.json`). Changes go into a new version.
- Engine calls that fail return `{ ok: false, code, reason }` with stable codes.
- `npm test` runs the part checks, the frozen-part check, both example scenes and road erasing in Node, without a browser.
- The scene format stays 0.4, so scenes from 0.4 open unchanged.

## 0.4.0

- Roads you draw along x or z, 1 to 3 cells wide, that join at crossings.
- Traffic lights at crossings with four arms, run by the engine.
- Buses that follow lanes, keep their distance and stop for red lights.
- Erasing removes only what you tap: one part, one bus, one road cell or one stretch of road.

## 0.3.0

- Seasons and weather (clear, cloudy, rain, snow, fog) with a strength slider.
- Hills you raise and lower by tapping, and ground tiles (grass, path, soil, water).
- Parts sit on the ground's height and react to season and weather.

## 0.2.0

- The part contract is settled: `meta`, `build`, optional `react` and `tick`, no imports.
- House and street lamp parts, and a part picker on the page.

## 0.1.0

- Grid ground from a size you type.
- The part validator, a first tree part, and a day/night slider.
