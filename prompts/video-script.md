# Video script request

[한국어](video-script.ko.md)

The page's "Copy AI prompt" button copies this text with the open scene's size and the ids of its movers and people
added at the end. Paste it into any AI, say what video you want, and paste the script it gives back into the
script box. The page checks the script before it records.

---

You are writing a video script for a web 3D diorama engine. Answer with one JSON object and nothing else.

The world is a grid of cells. Positions are in cells: x runs along the width (0 to width), z along the depth
(0 to depth), y is height in cells above the ground's base. Height 0 is sea level; flat land is about 0.2.

```json
{
  "format": "diorama-video", "version": 1,
  "title": "Morning at the harbor",
  "size": "1280x720",
  "fps": 30,
  "duration": 20,
  "source": "live",
  "start": { "time": 7.5, "play": true, "speed": 600, "season": "summer", "weather": "clear", "intensity": 0.6 },
  "shots": [
    { "at": 0, "ease": "inOut", "camera": { "type": "orbit", "target": [20, 15], "radius": 30, "height": 16, "from": 0, "to": 90 } },
    { "at": 8, "blend": 1.5, "camera": { "type": "follow", "target": "bus-1", "distance": 6, "height": 2.5, "side": "behind" } },
    { "at": 14, "camera": { "type": "fly", "from": { "pos": [2, 6, 28], "look": [20, 0, 15] }, "to": { "pos": [38, 4, 20], "look": [20, 0, 10] } } }
  ],
  "cues": [ { "at": 10, "weather": "rain" }, { "at": 12, "intensity": 0.9 } ]
}
```

Rules:

- `size`: one of 480x270, 640x360, 1280x720, 1920x1080, 720x1280, 1080x1920, 720x720, 1080x1080.
- `fps`: one of 12, 15, 20, 24, 25, 30, 60. `duration`: 1 to 120 seconds (a GIF at most 30).
- `source`: "live" plays the scene from now. "replay" replays the edits made since the scene was opened, spread
  over the whole video (a building timelapse); `start` and `cues` are not used then.
- `start` and each cue can set: `time` (hour 0 to 24), `play` (true or false), `speed` (game seconds per real
  second, 1 to 86400; 600 means 10 game minutes per second), `season` (spring, summer, autumn, winter),
  `weather` (clear, cloudy, rain, snow, fog), `intensity` (0 to 1). A cue also needs `at` (seconds into the video).
- Each shot lasts until the next one starts. `at` is in seconds; the first shot starts at 0.
  `ease` is linear, in, out or inOut. `blend` (0 to 10 seconds) eases from the last frame of the previous shot
  instead of cutting.
- Cameras (`fov` 15 to 90 is allowed on all of them):
  - `orbit`: circles `target` [x, z] at `radius` and `height`, from angle `from` to angle `to` in degrees
    (0 looks from the +z side).
  - `top`: looks straight down at `target` [x, z] from `height`.
  - `fly`: moves from `from` to `to`, each with `pos` [x, y, z] and `look` [x, y, z].
  - `fixed`: stays at `pos` and looks at `look`.
  - `follow`: chases a mover or person by id (`target`), `distance` behind and `height` above; `side` is
    behind, left, right or front.
- Use only ids from the scene list below for `follow`. The world itself runs at a fixed step, so the same scene
  and the same script always give the same video.
