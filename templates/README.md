# Templates (0.84)

Parts made to be copied. Each one passes `node tools/check-part.mjs` with no warnings, and its comments say what to
change (look for CHANGE). Copy the folder closest to what you make to `parts/<your-name>@1/`, set `meta.name`, and go.

틀(0.84): 복사해 쓰라고 만든 부품이다. 모두 `node tools/check-part.mjs`를 경고 없이 통과하고, 주석에 바꿀 곳(CHANGE)이
적혀 있다. 만들려는 것과 가장 가까운 폴더를 `parts/<내 이름>@1/`로 복사하고 `meta.name`을 바꾸면 된다.

| Template | What it shows |
|---|---|
| [`template-house@1`](template-house@1/part.js) | a 1 or 2 floor house: hollow walls with a room inside (shown when the roofs lift), pitched roof with eaves, door and step, panes lit at night, chimney, snow in winter |
| [`template-car@1`](template-car@1/part.js) | a road vehicle: wheels at y = 0, body, cabin, headlights at night |
| [`template-person@1`](template-person@1/part.js) | a person: hips, knees and shoulders for `pose`, a letter and a bag to hold |
| [`template-tree@1`](template-tree@1/part.js) | a tree: trunk, clumps of leaves resting on each other, `ctx.rng`, colors by season |
| [`template-wall@1`](template-wall@1/part.js) | a wall that joins its neighbors with `meta.joins` and `ctx.joins` |
| [`template-boat@1`](template-boat@1/part.js) | a boat: keel at y = 0, bow toward +z, cabin lit at night |

See [the part contract](../docs/part-contract.md), [the style guide](../docs/part-style.md) and, to give the job to
another AI, [the AI brief](../docs/ai-brief.md).
