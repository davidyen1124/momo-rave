# rave.glb: the page contract

A Tokyo rooftop at night, 1996 PlayStation style: Momo DJs from a beer-crate stage, a crowd of cats waves glow sticks,
the city glows below. Everything is built by script; nothing is edited by hand.

```
npm run model            # scripts/textures.mjs (tiles, sheet, atlas.json) -> blender.sh -P build_rave.py -> public/models/rave.glb
npm run model:preview    # blender.sh -P preview.py: every page camera, Momo round about, the crowd, the corners,
                         # .qa/model/sheet.jpg, and the sight check (.qa/model/sightcheck.json)
```

Every Blender goes through `blender.sh` (one Blender on the Mac at a time, `-t 0`). `build_rave.py` writes
`.qa/model/last_build.json`: every object with its triangles, parent, pivot and userData.

| file | what |
| --- | --- |
| `build_rave.py` | the roof, the stage and gear, the stairwell, shrine, AC units, laundry, bulbs, city, railway, tower, sky, moon; places Momo and the cats; bakes the light; exports |
| `momo/dj.py`, `momo/djpose.py` | Momo from MomoPrime's PS1 Momo, standing at the decks on his hind legs, built and cut the way the crowd cats are (their cartoon build, a few hundred triangles a piece, thin front legs), only bigger |
| `cats/poses.py`, `cats/crowd.py` | the crowd (six kinds, Zoomies coats), the sleeper and the watcher |
| `kit.py` | Geo and the primitives |
| `preview.py` | renders the GLB the way stage.js shades it (EEVEE), and the sight check |

## Units and axes

Metres, +y up. Momo faces +z (the crowd); his left is +x. Stage top y = 0, roof floor y = -0.5. glTF nodes carry
their pivots; meshes are stored relative to them. No quantization.

## Materials

One 1024x512 sheet (256-colour PNG) for `env`, `prop`, `cutout`, `glow`; 32 px tiles for the cloth materials. All
nearest-filtered. Colours are in COLOR_0 (sRGB written, linear stored, as before).

| material | the page's mode | in it |
| --- | --- | --- |
| `env` | 1: light baked into the vertex colours at half strength (page doubles) | roof, parapet, stage crates, table, tank, PA, stairwell, shrine, AC cases, laundry |
| `prop` | 0: lit per vertex | eyes, noses |
| `cutout` | baked like `env` but at full strength, alpha-tested | chain-link fence, tower lattice |
| `glow` | 2: as it is (fogged half) | bulbs, signs, vending front, exit sign, lanterns, city, train, sky, moon, sticks, mirror ball, PAR lenses |
| `fur`, `tabby`, `skin`, `plastic`, `metal`, `rubber`, `leather`, `fabric` | 0, tiles tinted by vertex colour (AO baked in) | Momo, cats, gear |

The bake: cool moonlight from **behind, on Momo's left** (`MOON_DIR` (0.3, 0.7, -0.65), same side as the moon in the
sky and the `moon` shot), warm bulbs over the floor, cold white from the vending machine, red-orange from the shrine
lanterns, pink from the DJ MOMO sign, magenta/cyan city glow from below the parapet. **stage.js `uKey` is still
(-0.35, 0.75, -0.55), from his right: it should be (0.35, 0.75, -0.55)** so props are lit from where the roof is.
`preview.py` uses the corrected key.

## Nodes

All at the top level unless shown as children. "facing" is the node's +z in the world.

### The desk (the tomb's gear, unchanged, from src/dj/layout.json)

`deck_A/B`, `mixer`, `cables`, `platter_A/B` > `record_A/B` > `label_A/B` (label UVs on the first `sleeve_`
picture, as stage.js expects), `tonearm_A/B` (length 0.3), `pitch_A/B`, `start_A/B`, all `ctl_*` controls (ctl,
kind, axis, travel, facing), `meter_A/B/M`, `carry` > `carry_label`. The record crate sits on four crates at
(1.5, 0, -0.42), turned 0.22 rad; its top at y 1.2, the sleeves up to ~1.37 (all in `roof`). Table: plywood top at the layout's y on four-high crate stacks at x +-1.02; a black
cloth hangs across its front between the stacks with the lit DJ MOMO sign on it (all in `roof`).

### Momo: `momo` (kind 'dj', pivot (0, 0, -0.16))

| node | parent | pivot (world) | userData | tris |
| --- | --- | --- | --- | --- |
| `body` | momo | (0, 0.52, -0.14), his haunches | | 794 |
| `leg_l`, `leg_r` | momo | on the stage under each hip (+-0.26, 0, 0.05) | kind 'leg', hip 0.52 (pivot to hip) | 163, 113 |
| `head` | body | (0, 1.56, -0.09), the neck | | 868 |
| `ear_l`, `ear_r` | head | ear roots (+-0.29, 2.00, 0.09) | kind 'ear' | 89, 123 |
| `eye_l`, `eye_r` | head | (+-0.16, 1.83, 0.22) | kind 'eye' | 86 |
| `pupil_l`, `pupil_r` | eye | on the eye | kind 'pupil' | 10 |
| `mouth` | head | | kind 'mouth', hidden: true | 16 |
| `phones` | head | (0, 1.85, -0.07); cups at x +-0.32, band top 2.11 | kind 'phones' | 448 |
| `bell` | body | (0, 1.44, 0.21), where it hangs | kind 'bell' | 142 |
| `tail_1` > `tail_2` > `tail_3` | body | each piece's root | kind 'tail' | 60, 60, 96 |
| `arm_l_upper`, `arm_r_upper` | momo | shoulders (+-0.345, 1.40, -0.06), found as a crowd cat's are | kind 'bone', length 0.6, shoulder (momo's own space) | 60 |
| `arm_l_fore`, `arm_r_fore` | momo | elbows, 0.6 below | kind 'bone', length 0.6 | 60 |
| `hand_l`, `hand_r` | momo | wrists, 1.2 below | kind 'hand', reach 0.2 | 260 |

Arm pieces hang straight down (-y) from their pivots, as in the tomb; puppet.js stands them up. They are six-sided
tubes, 0.1 thick at the shoulder and 0.085 at the elbow, as thin for him as a crowd cat's are for it. The left upper
arm carries the end of the left shoulder's black patch. Paws: white mittens, toes forward, pink beans on the palm (-z).
His build is the crowd's (poses.py Posed: the trunk kept at 0.82 of its height, widened 0.32 at the chest, head 1.4),
scaled so his crown is at 2.09; the headphones, collar, bell and drawn mouth are scaled with his head. (Until
2026-12-06 he was a boss cat: a bell of a trunk 1.7 wide, legs 40% thicker, arms 0.165 thick, 6705 triangles. David:
"why it looks so weird, can you just make it look like the crowd cat?")
Sizes: seat 0.52, chin 1.54, eyes 1.83, crown 2.09, ear tips 2.33. Total 3924 triangles.

### The crowd

Prototypes in a row at x = 30 + 1.6 i, z = 0, y = -0.5 (off the roof; the page copies them onto SPOTS and the perches).

`cat_<n>` (kind 'crowd', breed, coat; pivot on the floor between its haunches) > `cat_<n>_body` > `cat_<n>_head`
(neck), `cat_<n>_tail` (kind 'tail'), `cat_<n>_arm_l/_arm_r` (kind 'arm', length; pivot at the shoulder, hanging
-y) > `cat_<n>_stick_l/_r` (kind 'stick', glow, 0.28 long, in the paw).

| n | breed | coat | sits | n | breed | coat | sits |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 0 | short | tabby | 1.10 | 7 | chonk | silver | 1.15 |
| 1 | chonk | ginger | 1.20 | 8 | floof | cream | 1.20 |
| 2 | floof | calico | 1.15 | 9 | noodle | points | 1.20 |
| 3 | noodle | black | 1.25 | 10 | kitten | tortie | 0.64 |
| 4 | kitten | white | 0.66 | 11 | fold | tabby | 0.98 |
| 5 | fold | grey | 1.00 | 12 | short | calico | 1.00 |
| 6 | short | tuxedo | 1.05 | 13 | chonk | black | 1.20 |

835-841 triangles each. `ac_top_0/1/2` (kind 'perch', empties) mark the tops of AC units 0, 3 and 4 (y 0.55).

`sleeper` (kind 'sleeper', on AC unit 2 at (-6.8, 0.55, 3.8)) > `sleeper_body` > `sleeper_head` (kind 'head', pivot
at the neck; rotation.x negative lifts it). Ginger loaf, eyes shut, head towards +z.
`watcher` (kind 'watcher', on the front parapet at (-4.6, 0.5, 10.63), facing the city, seen from behind) >
`watcher_body` > `watcher_head`, `watcher_tail` (kind 'tail', swings about y).

### Moving scenery

| node | pivot | userData | notes |
| --- | --- | --- | --- |
| `woofer_0..3` | cabinet front centres, (+-2.65, 0.54 / 1.67, -0.53) | kind 'woofer', facing | two cones each (one node per cabinet) |
| `fan_0..4` | hubs, (-6.59, 0.17, z of unit) | axis [1,0,0] | AC fronts face +x |
| `door` | hinge, (6.97, -0.46, -1.81) | kind 'door' | +rotation.y opens it towards the crowd |
| `bulb_0..25` | each bulb | kind 'bulb' | 24 on the four strings, 2 on the mirror ball's wire |
| `mirrorball` | (0, 4.30, 4.50) | kind 'mirrorball' | glow, spins about y |
| `par_0..3` | (-1.35, -0.45, 0.45, 1.35; 4.65; -3.12) | kind 'par' | on the tank's top rail, aimed at the floor in the mesh |
| `laser` | (0, 4.08, -3.25) | kind 'laser' | on the tank top, front edge |
| `train` | (0, -3.0, -22) | kind 'train' | > `train_car_0..3` (glow, 20 m each); headlights on car 3 (+x end) |
| `tower_light_0..4` | on the tower, top (-25, 39.2, -92) down | kind 'lamp' | |
| `moon` | (16, 35.5, -72.4) | kind 'moon', facing | disc r 8, unfogged |
| `sky` | origin | | dome r 150, unfogged; stars 9-74 degrees up |

Static: `roof` (everything on the roof, one mesh per material), `city` (95 buildings, signs, railway, tower).

## Layout

Roof x -7.5..7.5, z -5.8..10.5, parapet 1.0 high; chain-link fence on the back and sides, a low rail on the front.
Stage x +-2.1, z -1.5..2.0 (crates two high + plywood), crate step at the front. Water tank z -3.2..-5.4, y 1.6..4.0,
3.6 wide, banner on its front. PA on crates at x +-2.7, z ~-0.8. Stairwell x 4.6..7.4, z -5.4..-1.8, 2.8 high,
vending machine beside the door. Shrine and torii in the -x back corner; AC units along x = -6.8, z 0.6..7.0; laundry
poles at x 6.75. Bulb strings from the tank frame's masts (+-1.92, 5.6, -3.12) to poles at the front corners
(+-7.1, 5.8, 10.1). In the keep-clear box (x -3..3, z -0.2..10.5) nothing but the desk itself, its gear and Momo
rises more than 1.3 above the roof (checked on the GLB); the bulbs and the mirror ball hang over it, above 4 m.

City: blocks out to ~135 m, tops between -12 and +15, neon signs turned to face the roof, a row of low roofs at
z ~ -13, the elevated line at z -22 (deck y -3.0), the red and white tower at (-25, -25..+40, -92).

## Triangles (budget 45k, 3 MB)

| group | tris |
| --- | --- |
| Momo | 3924 |
| roof (static) | 5028 |
| gear and moving parts | 2896 |
| city | 2604 |
| crowd prototypes (14) | 11,628 (827-838 each) |
| sleeper, watcher | 676, 700 |
| sky, moon, train | 240, 14, 108 |
| **total** | **27,826**, 2.09 MB |

241 objects. The page multiplies the crowd: 26 SPOTS + 3 perches = 29 cats on the roof (~24k
triangles), about 55k drawn per view.

## Sight check (preview.py)

Rays from each shots.js camera to 631 points on Momo and 27 on the desk, counting only points inside the frame:
no scenery hides any of them in any shot. The only things in the way are the desk itself (Momo's hands behind the
table edge from `front`, the table edge in `low`, which is meant) and, on the page, crowd cats near the `moon` camera.
