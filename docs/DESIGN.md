# MOMO RAVE — design

David (2026-12-06): "take a look at tomb-raver … make it as momo, but i want to redesign the whole thing, we could
still use dj, and […] change the whole layout but keep the aesthetic and it doesn't need
to be house, make it japanese cartoon or manga like rave with meow meow".

What stays from tomb-raver: the **1996 PlayStation look** (≈360 lines, vertices snapped to whole pixels, affine
texture swim, 15-bit colour with an ordered dither, vertex-baked light, fog, 30 fps, rigid-piece characters), a DJ
who **really mixes on a real mixer** (a control moves only while a fingertip — now a paw — is on it, and the sound
follows), and the idea of an endless set. Everything else is new.

## The idea in one line

Every night the neighbourhood cats hold their secret meeting (猫の集会) on a Tokyo rooftop, and it is a rave: Momo,
the boss cat, DJs from a stage of beer crates under the water tank, and you watch it as a **manga that draws itself
live** — PS1 3D inside manga panels that re-cut on every musical phrase, with screentone, speed lines and katakana
sound effects that land on the beat.

## The first ten seconds

1. The page opens on a **manga volume cover**, drawn by the game itself (David, 2026-12-06: no image_gen on the
   cover, the card or the icons; the game's PS1 and manga look everywhere). The cover is the game **running live**
   before the music does (David, 2026-12-06, after Momo Daiko's opening): Momo standing at two turntables with the
   first record in his headphones, nodding to it at half time with a paw up, and every few bars a paw to the cup to
   listen, head tilted; the crowd's glow sticks held up and swaying, the lights, lasers and moon moving, the focus
   lines redrawn a few times a second, the camera drifting a few degrees. The picture fills the screen to every edge
   (no band, no volume number). Over the top, **MOMO RAVE** is lettered like the page's sound effects, with 屋上ねこ集会
   under it; over the bottom, one line in a narration box ("Momo the cat DJs the rooftop all night. Sound on.") and
   one button, **Start the set**, which fills with pink while the roof and the first record load. A still of the
   cover is the first paint, and dissolves into the live picture once it is drawn.
2. Press it and the cover, its last live frame kept on it, **turns like a page** (right to left, the way manga is
   read) onto page 1: a wide panel of
   the rooftop under the moon, then Momo's paw pulling a record from the crate (シュッ), the needle dropping (ポトッ),
   a crowd cat's ears pricking (ピクッ). The first beat lands and the page gets its first ドン.

## The page (the layout)

The screen is a manga page. Each panel (koma) is a live PS1 render of the rooftop through its own camera.

- **Paper**: off-white page, crisp black ink borders (≈ 2.5–3 px at 1x), gutters wider between rows than between
  columns, as in printed manga. Panels can be slanted, the way real pages slant them (References/LAYOUT.md,
  `src/webgl/layout.js`, checked by `npm run check`): 1–3 slants a page, tier lines tilted 3–8° and all the same way,
  vertical gutters plumb or leaned 9–16°, never carrying on into the tier below; tall panels beside stacked ones; on big moments one panel breaks its border (断ち切り) and runs
  to the edge of the screen. In a breakdown the gutters go black (the manga convention for night and memory).
- **Panels re-cut on the phrase** (every 8 bars at a phrase line from the beat map), and never sooner: a page stays
  at least 8 bars (~12 s), a new section waits for that, and the page before a drop is left up so the drop turns it
  (David, 2026-12-06: "it sometimes change the scene too quickly"; `src/director.js`). The way the original's
  director cut cameras. The layout follows the music:

| Section | Page | Cameras | Ink |
|---|---|---|---|
| intro / outro | 3–4 calm panels | wide, crowd, paws | light tone |
| verse | 4–5 panels, one slanted | momo, paws, cat close-up, crowd | SFX on the one |
| build | narrow panels that multiply and tilt, the last ones tiny close-ups (eyes, paw on FILTER) | face, paws, cat eyes | ゴゴゴ grows, flow lines |
| drop | ONE borderless splash for 4 bars (~6 s), then 3 big slanted panels | low hero shot, wide | 集中線 focus lines on Momo, ドン!! huge, crowd jumps, lasers |
| breakdown | 2–3 wide quiet panels, black gutters | city, moon, one cat | シーン |
| mix | the page splits A / B down a diagonal: a paw in each | paws A, paws B, momo | narration boxes |

- **SFX lettering** in katakana (from a heavy display font, double-stroked black on white, each glyph jittered and
  scaled like hand lettering) pops on the beat over the panels, each with a small English gloss beside it, the way
  official English manga print them: ドン BOOM, ゴゴゴ RUMBLE, シーン SILENCE, ニャー MEOW, キュッ SQUEAK, チリン JINGLE,
  ガタンゴトン CLACK-CLACK, ガチャ CLICK, ワー WOO, ポトッ DROP, シュッ SWISH, ピクッ TWITCH, キラキラ SPARKLE.
- **Narration boxes** (square, top corner of a panel) say what Momo is doing, as the original's gold type did:
  "Takes half the low out of B." Blue box when it is your request. A **speech balloon** when a cat says something
  ("Nya!"), spiky for a shout.
- **Margins**: the page number and the chapter title (the record playing: sleeve, title, style, BPM, deck) sit in
  the margin like a magazine's 柱 notes; the controls are a strip in the bottom margin.

Reading order is right to left, top to bottom (manga), so the first panel of each page is top right.

## The rooftop (one Blender scene, PS1 style)

A five-storey building in a Tokyo back street, at night, seen from its roof. Rooftop ≈ 15 × 16 m, DJ at the back.

- **Stage**: a platform of stacked plastic beer crates (yellow, red, blue) with plywood on top, 0.5 m above the roof.
  The gear from tomb-raver (two turntables, the mixer, the record crate: `src/dj/layout.json`), on a plywood table on
  more crates. Momo stands behind it, on his hind legs, the way DJs do (no stool: David, 2026-12-06).
- **Behind him**: the FRP water tank on its steel frame (square embossed panels), hung with a hand-painted banner
  猫の集会 / MOMO RAVE. PA stacks either side on crates. PAR cans on the tank frame, the laser on top of the tank.
- **Around**: the stairwell house (塔屋) with a steel door and an exit sign, a glowing drink vending machine beside it,
  flyers pasted on its wall; a row of outdoor AC units with spinning fans (the "subwoofers": they spin with the
  bass); a tiny rooftop shrine with a red torii and two lanterns; a laundry pole with towels and a mirror ball; a zig-
  zag of bare bulbs over the crowd; a parapet with a chain-link fence.
- **Beyond**: the city at night (low-poly blocks with lit windows and neon in katakana), an elevated railway that a lit
  train crosses every few minutes, a distant red-and-white lattice tower with blinking lights, a big moon.
- **Crowd**: ~28 cats sitting up on their haunches, glow sticks in both front paws, six body kinds (Zoomies' kinds:
  short, chonk, floof, noodle, kitten, fold) in many coats. More on the AC units and the water-tank frame. One cat
  asleep on an AC unit, one silhouetted on the parapet against the moon.

## Momo

White, black patches on the LEFT shoulder and LEFT hip, a dark cap heavier over the RIGHT ear, black tail,
yellow-green eyes, pink nose with a black smudge, navy collar with a gold bell. Headphones. From MomoPrime's PS1 Momo,
rebuilt for this rig: body, head (nods, turns to the crate, looks at the crowd), ears (twitch), eyes (blink; pupils
widen on a drop, the way an excited cat's do), an open mouth for a meow, a tail that keeps time, and front legs as
rigid PS1 pieces (upper, fore, paw) that `src/dj/puppet.js` stands up with two-bone reach, as the original did.
He is one of the crowd, only bigger and standing: their cartoon build (a cat's trunk, a little wider at the chest, the
head a little big), cut as coarsely, with thin front legs and round paws (David, 2026-12-06: "can you just make it
look like the crowd cat?", of the boss-cat build he had, a bell of a trunk with sausage arms).

## The music

David (2026-12-27): "can we also use ace music model to generate more Japanese manga rave music … ask Astra to listen and
keep generating until it is good". So the record box holds our own songs (`docs/MUSIC.md`): the records of a Tokyo cat
rave from the 1990s to now, each one a different kind of rave with a hook one hums afterwards: para para disco (Maneki
Para Para), festival trance with a shamisen (Matatabi), denpa techno (Nyan Nyan Alert), the minutes of the cats' meeting
as hardcore techno (Igi Nashi!), happy hardcore about ramen that is too hot (Nekojita Hardcore) and bittersweet hands-up
trance (Last Train Cat).

They are sung in Japanese, about the roof, the night and snacks ([LYRICS.md](LYRICS.md)), with calls for the crowd to
shout. A record coming back for a second time is let go shortly before its first drop, so the chorus lands on the
change and the set never repeats a mix exactly. More songs can join the box at any time (`docs/DEVELOPMENT.md`). Every
track is beat-mapped (Beat This! + Demucs, `Tools/songmap.py`): beats, downbeats, 8-bar phrases, sections (intro, verse,
build, drop, breakdown, outro) and an energy curve. The deck plays the recording at the speed its pitch fader says (±8 %,
like vinyl: pitch moves with it), and the brain plans mixes in bars against those maps, as the original did against its
generated records.

## Interaction

- **Ask for something** (kept): press a knob or fader in any panel that shows the desk and drag; Momo's nearer paw
  goes there and turns it; let go and he puts it back. Blue narration: "By request: FILTER A".
- **Tap a cat** in any panel: it meows (a CC0 recording), jumps, and a ニャ! balloon pops from it.
- **Tap Momo**: he meows back, an arm goes up.
- **Pick the next record**: a strip of sleeves; he nods and plays it next ("Requested: … — next").
- **Tap a panel** to blow it up into a splash until the next phrase; **drag inside a panel** to look round (limits per
  camera, as before); scroll to move in.
- Controls in the bottom margin: Auto page · Full (one camera, the original's view) · camera 1–5 · Records · Mute.
  Keys: A, F, 1–5, M, R.

## Events (things that happen by themselves)

The train crosses (ガタンゴトン) and the cats on the parapet watch it. The stair door opens (ガチャ) and a late cat
joins the crowd. On the biggest drop of a track: fireworks far over the city (ヒュ〜 ドーン). The sleeper on the AC
unit wakes for the drop and falls asleep again in the breakdown (スピー). The glow sticks change colour together on
every section, each track having its colours (the way fans switch penlights). The bell on Momo's collar chimes when he
throws an arm up (チリン). The mirror ball turns; the bulbs chase on the beat in a build.

## Sizes

| Size | Page |
|---|---|
| Phone portrait 402×712 | one tall page, 2–4 panels stacked/slanted; margin strip with 5 controls; narration inside panels |
| Phone landscape 874×340 | one wide strip of 2–3 tall panels to a thin paper edge on every side (under the home bar and past the camera island, as a film fills the screen); the controls at the right end of the top margin, beside the chapter and the record |
| Duo outer 382×580 / 594×368 | like the phone |
| Duo inner 669×866 / 951×584, narrow 1024×768 | a page with 3–5 panels |

Every shape: the page is laid out for the page area it has now, looked at every frame (a phone turned, Safari's bars,
a Duo opened), never for the one it had at load; no paper below or beside the panels but the margins that hold the
chapter line and the controls (David, 2026-12-06).
| Laptop 1512×826, short 1280×640/1440×700, wide 1920×1080 | a spread: 3–6 panels across the whole width |

## Look rules

- Panels: the PS1 pass, the picture ≈ 360 lines tall over the whole screen, whatever the panel's size.
- Page: crisp ink at device resolution; screentone as real dots (≈ 60 LPI at 1x); one paper colour.
- Phone bars take the paper colour (html/body background), black in a breakdown.
- No anime/manga/game characters, logos or scenes copied; generic manga language only.
- `prefers-reduced-motion`: pages re-cut only on 16-bar phrases, no shake, no flashing; SFX fade in instead of popping.

## References

The original (`README.md`, `docs/REFERENCES.md`), research in `References/` (manga craft, Japanese club culture,
rooftops, PS1 technique, sounds).
