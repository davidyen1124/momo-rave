# Momo Rave: development notes

Momo Rave began as a copy of [tomb-raver](https://github.com/davidyen1124/tomb-raver) (its engine: the PS1
renderer, the rigid-piece DJ, the hands that are the only thing allowed to move a control, the mixer and the DJ's
brain). The setting, the page, the music and the characters are new. See [DESIGN.md](DESIGN.md) for what it is meant
to be, and [MUSIC.md](MUSIC.md) for where the music came from and what it may be used for.

## Commands

```sh
npm install
npm run dev          # http://localhost:5290 (needs the songs in local/songs, see below)
npm run build        # dist/, with the songs copied in (tags stripped); fails if a song is missing
npm run preview      # http://localhost:5291, the build
npm run deploy       # build, then vercel deploy --prod (project momo-rave)
npm run songs -- local/songs/<id>.mp3 --title "Title" --family A|B|C|D [--parapara]   # beat map → src/tracks/<id>.json
npm run model        # textures + Blender → public/models/rave.glb (assets-src/blender/README.md)
npm run art          # cover, logo, sleeves and the paw pointer → public/art
npm run meta         # icons, favicon and the social card from the cover painting
npm run gen          # paintings with Codex image_gen (assets-src/art/manifest.mjs) → assets-src/art/raw
```

## How it fits together

| File | What it does |
|---|---|
| `src/main.js` | Boot, the cover, the loop, the page's director (which layout when), the lettering on the beat, touch |
| `src/webgl/stage.js` | The rooftop: loads `rave.glb`, the PS1 shader, lights, crowd (cloned from prototypes), beams, fireworks, the train and door; `draw(camera, target)` photographs it into one panel's picture |
| `src/webgl/page.js` | The manga page: templates per screen shape (portrait, landscape, short) and mood, slanted panels in reading order, each panel a render target at console resolution, composited on paper with ink borders, screentone, focus and speed lines |
| `src/webgl/shots.js` | The cameras a panel can be: where each stands, what it looks at, how far it may be turned |
| `src/ink.js` | HTML lettering over the panels: katakana sound effects with English glosses, narration boxes, balloons |
| `src/dj/brain.js` | What Momo decides: the next record (a visitor's pick first), every mix and trick planned in bars on the beat maps |
| `src/dj/hands.js` | The only thing that moves a control, and only while a paw is on it |
| `src/dj/puppet.js` | Momo's body: two-bone front legs, head, ears, eyes, bell, tail |
| `src/audio/deck.js` | A turntable for a recording: plays it a sixteenth at a time at the pitch fader's speed, its tempo drift ironed out by the beat map |
| `src/audio/tracks.js` | The record box: beat maps from `src/tracks/*.json`, songs fetched and decoded only when needed (at most three held) |
| `src/audio/mixer.js` | Two channels with an isolator EQ and filter, crossfader, echo and reverb, compressor and limiter |
| `src/audio/sfx.js` | Meows (formant synthesis), the collar bell |

## Music files

The songs are not in git. They live in `local/songs/<id>.mp3` (named after their beat map); the dev server serves them
at `/songs/<id>.mp3` and the build copies them into `dist/songs/` with their ID3 tags stripped (the tags carry the
generator's account name, which never goes on the page). A new song: put the MP3 in `local/songs/`, run
`npm run songs` on it, read the bar table it prints, and fix a section in the JSON by hand if it is wrong.

## Rules kept from tomb-raver

- A control moves only while one of Momo's paws is on it, and the sound follows the control.
- The picture is about 360 lines tall over the whole screen, vertices snapped to whole pixels, textures warping, 15-bit
  colour with an ordered dither, at 30 frames a second.
- No debug switches in the page: QA plays it as a visitor would.
