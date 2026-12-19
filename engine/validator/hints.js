// Fix hints (0.84): for each failed check, one line on how to fix it, so whoever made the part (a person or an AI)
// can read the report and change the right thing. Keyed by the check's id and, for the sandbox run, its message.
const SANDBOX = [
  [/did not return a 3D object/, 'end build with `return group;`, where group is a new ctx.THREE.Group() holding the pieces'],
  [/goes outside its cells|goes outside its cell/, 'move or shrink the pieces on the sides named: x must stay within ±width/2 and z within ±depth/2, or make the footprint bigger'],
  [/goes below the ground/, 'raise the pieces: the lowest point must be at y = 0 (a box of height h sits on the ground at y = h / 2)'],
  [/height [\d.]+ >/, 'lower the tallest piece, or raise meta.maxHeight to the height shown (at most 60)'],
  [/floating piece/, 'lower each piece named by the gap shown so it rests on the one under it, or add a post or wall under it'],
  [/pose /, 'in pose, swing the arms and legs less so the figure stays inside its cell and under maxHeight'],
  [/joins /, 'with every mix of joined sides, draw only to the edge of the cell (±0.5)'],
  [/is not a function|is not defined|Cannot read/, 'a name is wrong or missing: use only ctx.THREE, ctx.mat, ctx.rng and the params passed to build'],
];
const BY_ID = {
  forbidden: 'take out the words named (even in strings and color names); a part uses only ctx, never the page, the network or timers',
  exports: 'write `export const meta = { ... }` and `export function build(ctx, params) { ... }`',
  onlyAllowed: 'export only meta, build, react, tick and pose; keep helpers as plain functions without export',
  meta: 'fix the meta fields named; see docs/part-contract.md, "meta"',
  ref: 'the folder must be named <meta.name>@<meta.version>, for example parts/house-red@1',
  budget: 'use fewer segments on cylinders and spheres (8 is plenty), merge repeated pieces, or raise meta.budget (at most 4000)',
  time: 'build less: fewer pieces, fewer segments, no loops over thousands of items',
  load: 'the file has a syntax error; check brackets and commas near the line named',
  manifest: 'run node tools/freeze-parts.mjs after changing a released part, or copy it to a new version',
  pin: 'the scene expects another file for this part: open the version the scene names, or save the scene again',
};

export function fixFor(check) {
  if (!check || check.ok) return '';
  if (check.id === 'sandbox') {
    for (const [re, fix] of SANDBOX) if (re.test(check.detail || '')) return fix;
    return 'read the message: build threw an error while it ran';
  }
  return BY_ID[check.id] || '';
}

// Adds a fix line to every failed check in a list (in place) and answers the list
export function withFixes(checks) {
  for (const c of checks) if (!c.ok) { const f = fixFor(c); if (f) c.fix = f; }
  return checks;
}
