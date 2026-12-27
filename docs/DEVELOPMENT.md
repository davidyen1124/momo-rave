# Momo Rave: development notes

Momo Rave began as a copy of [tomb-raver](https://github.com/davidyen1124/tomb-raver) (its engine: the PS1
renderer, the rigid-piece DJ, the hands that are the only thing allowed to move a control, the mixer and the DJ's
brain). The setting, the page, the music and the characters are new. See [DESIGN.md](DESIGN.md) for what it is meant
to be, and [MUSIC.md](MUSIC.md) for where the music came from and what it may be used for.

## Commands

```sh
npm install
npm run dev          # http://localhost:5290
npm run check        # the record box, the pacing of the pages, every page layout
npm run build        # dist/
npm run preview      # http://localhost:5291, the build
npm run songs -- public/songs/<id>.mp3 --title "Title" --family "para para" [--parapara]   # beat map → src/tracks/<id>.json
npm run model        # textures + Blender → public/models/rave.glb (assets-src/blender/README.md)
npm run art          # cover (from its renders), record labels and the paw pointer → public/art
npm run meta         # icons, favicon and the social card from their renders
npm run gen          # texture paintings with Codex image_gen (assets-src/art/manifest.mjs) → assets-src/art/raw
```

## Publishing

A push to `main` builds the site and publishes it to GitHub Pages at <https://davidyen1124.github.io/momo-rave/>
(`.github/workflows/deploy.yml`).

## How it fits together

| File | What it does |
|---|---|
| `src/main.js` | Boot, the cover, the loop, the page's director (which layout when), the lettering on the beat, touch |
| `src/webgl/stage.js` | The rooftop: loads `rave.glb`, the PS1 shader, lights, crowd (cloned from prototypes), beams, fireworks, the train and door; `draw(camera, target)` photographs it into one panel's picture |
| `src/webgl/layout.js` | The koma-wari: page templates per screen shape (portrait, landscape, short) and mood as slanted guillotine cuts in degrees, the margins and gutters; `npm run check` lays every one out at every size against the rules in References/LAYOUT.md, `npm run layouts` draws them all (.qa/layouts.png) |
| `src/director.js` | When the page turns: on a bar line, at least 8 bars and about 12 seconds after the last page, a 4-bar splash on a drop (`npm run check` plays the records through it) |
| `src/webgl/page.js` | The manga page: lays out layout.js's templates in reading order, each panel a render target at console resolution, composited on paper with ink borders, screentone, focus and speed lines; looks at the page area every frame (`fit`) and lays out again when it changes |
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

The songs are in git, `public/songs/<id>.mp3`, named after their beat map (where they come from and how one is made:
[MUSIC.md](MUSIC.md)). A new song:

1. Put the MP3 in `public/songs/`, without ID3 tags and with a little air (60 ms) before the first beat.
2. Run `npm run songs` on it (Tools/songmap.py says how to set it up). `--family` is the style as the page prints it,
   `--parapara` is for songs the crowd dances in unison.
3. Read the bar table it prints and fix `src/tracks/<id>.json` by hand where it is wrong: the sections, `voice` (the bar
   where the words start) and the outro (it starts where they have ended). Mixes are planned on those two. If a choir
   still sings in the outro, add `"tail": 0`: then the record is gone by the change.
4. A sleeve: a line in `assets-src/art/manifest.mjs`, `npm run gen sleeve-<id>`, `npm run art`, and `npm run model` for the
   label on the deck.
5. `npm run check` fails if the song, the map or the sleeve is missing, if the beats don't run evenly, or if no other
   record is close enough in tempo to be blended with it.

## The cover, the card and the icons

The cover on the page is the game itself, live (`main.js`, "the cover, alive": the `cover` camera in `shots.js`, its
lens sized and shifted every frame so Momo sits between the name and the line over the bottom; `View.shift` is that
lens shift). The stills below are only its first paint, and the social card and the icons.

They are photographs of the game, not paintings. The roof, Momo and the crowd are drawn by the game's own renderer
and page, and the name is lettered like the page's sound effects. `scripts/cover/` is a tool page for the dev server
that poses the room (a drop, his paw up, both records spinning) and draws one frame. It is not part of the build.
With `npm run dev` running, set a window (headless is fine) to the picture's size, open
`http://localhost:5290/scripts/cover/?shot=<shot>`, wait for the title to read `ready`, and screenshot the window
into `assets-src/art/raw/`:

| shot | window | file |
|---|---|---|
| `p` | 1024×1536 | `keyart-p.png`, the cover held upright |
| `l` | 1536×1024 | `keyart-l.png`, the cover everywhere else |
| `og` | 1200×630 | `og.png`, the social card, lettered |
| `icon` | 512×512 | `icon.png`, his face alone on the cover's pink |

Then `npm run art && npm run meta`. `pos`, `look` and `fov` in the address move a camera; `focus` and `sticks` change
the focus lines and the glow sticks' colours. The record labels in the box are cut down from the sleeve paintings to
the 32-pixel, 15-bit label that sits on the deck. The cover's name is HTML (`index.html`, `.logo` in
`src/styles.css`), and `scripts/cover/index.html` repeats it for the card.

## Rules kept from tomb-raver

- A control moves only while one of Momo's paws is on it, and the sound follows the control.
- The picture is about 360 lines tall over the whole screen, vertices snapped to whole pixels, textures warping, 15-bit
  colour with an ordered dither, at 30 frames a second.
- No debug switches in the page: QA plays it as a visitor would.
