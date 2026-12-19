# Part style guide (0.84)

[한국어](part-style.ko.md)

How a part should look so it sits well beside the others. The [part contract](part-contract.md) says what a part
must do; this says what makes it good. `node tools/check-part.mjs` warns about the points it can measure.

## The look

- **Small and friendly, like a model railway.** Simple shapes with flat faces (the palette's materials are flat
  shaded), no textures, no tiny noise. Read it from above at a distance first: the outline matters more than detail.
- **Soft, warm colors.** Take the big surfaces from the palette by name: `ctx.mat('wall')`, `'wallWarm'`, `'roofRed'`,
  `'roofBlue'`, `'roofGreen'`, `'glass'`, `'door'`, `'metal'`, `'plinth'`, `'path'`, `'bark'`, `'leafA'`, `'rock'`.
  Add your own colors with `ctx.mat('#rrggbb')` for accents and clothes. Keep them a little muted: no pure white or
  black on big areas, no neon.
- **Two to four colors per part,** one of them clearly the main one.
- **The front faces +z.** Put the door, the face, the headlights or the bow there. The back and sides get something
  too (a pane, a pipe), so a turned part does not show a blank wall.

## Sizes

One cell is 2.5 m. Use [the size chart](size-chart.md) and say `sizeAs` in meta so the check measures it.

| Thing | Size in cells |
|---|---|
| One floor | 1.2 high (a roof adds up to 1.4) |
| Door | 0.3 wide, 0.55 high |
| Pane | about 0.3 × 0.3, its bottom 0.5 above its floor |
| Step or plinth | 0.05 to 0.1 high |
| Eaves | the roof 0.1 to 0.15 past the walls |
| Grown person | 0.68 high |
| Car | 1.7 long, 0.6 high, wheels 0.12 round |
| Tree | 2.8 to 6.4 high, its leaves within the cell |

## Detail in three layers

1. **Big shapes:** the body that makes the outline. A house is walls and a pitched roof; a car is a body, a cabin and
   wheels; a tree is a trunk and clumps of leaves.
2. **Edges:** what makes it look built: a plinth under walls, eaves, sills and frames, a bumper, a rim on a pot.
3. **Accents:** one to three small things that say what it is: a chimney, a sign, a lamp, a flag, a mailbox.

Typical counts: a small prop 4 to 15 pieces, a house 10 to 40, a vehicle 10 to 30, a person about 16. Use 6 to 10
segments on cylinders and spheres; more is not seen. Repeated pieces (fence posts, panes) can share one geometry.

## Every piece rests on something

Stack pieces: each sits on the ground or on another piece (the check fails on a gap over 0.03). A box `h` high
sitting on `y0` has its middle at `y0 + h / 2`. Snow, a sign or a lamp sits on the roof, wall or post under it.

## Light, time and weather

- **Night:** homes, shops, schools and other buildings light their panes at dusk and at night: listen to `dayPhase`
  and swap the pane material to `ctx.mat('glassLit')`. Vehicles light their headlights. Swap materials; never change
  a palette material in place.
- **Shadows:** set `castShadow = true` on the big pieces (walls, roof, body, trunk). Thin and flat pieces (panes, lines
  on the ground) do without.
- **Seasons and weather:** snow on roofs in winter or while it snows, leaves that turn in autumn. Listen to `season`
  and `weather` and keep what you receive in `obj.userData`, since `react` gets only what changed.

## Insides

A building people go into can have rooms (see the part contract, "Rooms and the inside view"). Seen from above with
the roof lifted, it should read at a glance: a few rooms divided by thin walls, two or three pieces of furniture each
(a bed, a table and chairs, a counter, desks), a floor color that differs from the walls, and nothing taller than the
walls. Put the room spots where a person would be: on the edge of a bed, on a chair, behind a counter.

## Variety

- **Params** for what a person would choose: colors, floors, a style. Every param should change something.
- **`ctx.rng()`** for small differences between copies (a tree's clumps, a crate's tilt). Never `Math.random()`.

## Avoid

- One box, or one color, for a whole part.
- A small thing in a big footprint: give it the footprint it fills.
- Pieces that float, or lie just above what they should touch.
- See-through or glowing materials on big areas.
- Words or numbers drawn as many tiny boxes.

## Good parts to copy

| Kind | Look at |
|---|---|
| Building | `house-basic@2`, `hanok@1`, `shop-basic@1`, `fire-station@1` |
| Vehicle | `car-basic@2`, `bus-basic@2` |
| Boat | `fishing-boat@2` |
| Person | `person-basic@2` |
| Tree | `oak-tree@1`, `cherry-tree@1` |
| Joining | `stone-wall@2`, `fence@1` |
| Street | `streetlamp@2`, `bench@2` |

Most of these were made before `sizeAs` (0.84), so the check warns about that one point; copy their look, and
add `sizeAs` to yours. The [templates](../templates/README.md) are made to be copied and pass with no warnings.

## Before it is done

- `node tools/check-part.mjs` prints PASS with no warnings.
- From above, the outline says what it is.
- It looks right at night and in winter, if it listens to them.
- Its size is the size chart's for its kind.
