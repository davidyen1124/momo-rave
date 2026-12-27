// Art direction for MOMO RAVE. Every picture here is drawn by the image model in Codex CLI
// (scripts/gen.mjs), then cut down to console-sized textures.

const PALETTE = 'Palette: night navy (#141a33), concrete greys, sodium-lamp orange (#f0a040), with neon magenta (#ff3d9a) and cyan (#36e0e0) accents.'

// a flat surface that will be shrunk to 64-256 pixels and repeated across walls and floors
export const STYLE = `STYLE: A hand-painted texture for a late-1990s PlayStation-era 3D game set on a Tokyo rooftop at night: the look of scanned photo-source textures retouched by hand, slightly soft, bold readable shapes with no fine detail that would turn to mush when shrunk, a limited palette, soft shading baked in, no specular gloss. Strictly a flat-on, orthographic view of a flat surface, evenly lit, with no perspective and no shadows cast by anything outside the picture. The surface fills the whole canvas edge to edge. No border, no frame, no vignette, no text unless the brief asks for it, no watermark. ${PALETTE}`
const TILE = 'It must tile seamlessly: the left edge continues into the right edge and the top edge into the bottom edge.'

// page art: manga illustration, not a texture
const MANGA = 'STYLE: Japanese manga artwork: confident black ink linework of varied weight, screentone dots and gradients, speed lines, high contrast, flat colour fills with a little cel shading. Original characters and lettering only: no real brands, artists or characters.'

export const CUTOUT = 'Isolated subject only on a fully transparent background: no backdrop, no floor, no shadow, no glow spreading into the background.'

const MOMO = 'Momo is a white cat with black patches on his LEFT shoulder and LEFT hip (the cat\'s own left), a dark cap over the top of his head that is heavier over his RIGHT ear, a black tail, yellow-green eyes, a pink nose with a small black smudge, and a navy collar with a gold bell. The attached reference photos show him; draw him exactly like him in manga style, with these markings on the correct sides.'

const SQ = 'square, 1024x1024'
const LAND = 'landscape 3:2, 1536x1024'
const PORT = 'portrait 2:3, 1024x1536'

export const ASSETS = [
  // ——— kept from tomb-raver ———
  {
    name: 'crate',
    size: SQ,
    prompt: `One face of a sturdy wooden supply crate, seen flat-on and filling the canvas exactly: a frame of four thick boards around the edge, vertical planks inside it, one diagonal brace from corner to corner, iron nails, and dark iron brackets on the four corners. Weathered, sun-bleached wood with a few knocks.`,
  },
  {
    name: 'speaker',
    size: PORT,
    prompt: `The front of a tall, black club loudspeaker cabinet, seen exactly flat-on and filling the canvas: a plywood box covered in scuffed black carpet, a wide rectangular horn flare across the top quarter, and below it two large round woofer cones one above the other, each with a grey paper cone, a black dust cap, a rubber surround and a ring of eight screws. Steel protectors on the four corners. Dust in the corners, a strip of gaffer tape.`,
    plain: true,
    style: 'STYLE: A hand-painted texture for a 1996 PlayStation-era 3D game: slightly soft, chunky brushwork, limited palette, soft shading baked in. Strictly flat-on and orthographic, evenly lit. No text, no logo, no border.',
  },

  // ——— rooftop textures ———
  { name: 'roof-floor', size: SQ, prompt: `A rooftop floor seen from straight above: green-grey painted waterproof coating over concrete, with a few straight seams, scuffs, tyre-like drag marks and pale rain stains, one hairline crack. ${TILE}` },
  { name: 'parapet', size: SQ, prompt: `A weathered grey concrete parapet wall, flat-on: board-formed concrete with faint horizontal shuttering lines, a few pits, dark vertical rain streaks and pale mineral stains. ${TILE}` },
  { name: 'fence', size: SQ, transparent: true, plain: true, prompt: `Galvanised steel chain-link fence, flat-on, filling the canvas: a regular grid of diamond-shaped wire mesh in dull silver-grey wire with a little orange rust, thick enough to read when shrunk to 64 pixels (about 8 diamonds across). The gaps between the wires are fully transparent. It tiles seamlessly on all four edges. ${CUTOUT}` },
  { name: 'tank-panel', size: SQ, prompt: `The side of an FRP water tank, flat-on: pale blue-grey glass-fibre panels in a 2 by 2 grid of four square embossed panels (each with a raised square frame and a diagonal-free flat centre), a row of bolts at the seams, light grime and a few streaks. ${TILE}` },
  { name: 'crate-side', size: SQ, prompt: `The long side of a stackable plastic beer crate in LIGHT GREY plastic (neutral pale grey so it can be tinted yellow, red or blue later), flat-on, filling the canvas exactly: two big oval hand-holes, vertical ribs, a raised rim top and bottom, and the generic moulded letters "BEER" on the panel (only that word, no brand, no logo). Scuffed, a little dirty.` },
  { name: 'plywood', size: SQ, prompt: `A worn sheet of plywood, flat-on: pale brown veneer grain, scuffed edges, a few stencilled generic marks in black paint (an arrow, a number "12", a cross), a couple of screw holes and water stains. ${TILE}` },
  { name: 'ac-front', size: SQ, prompt: `The front of a Japanese outdoor air-conditioner condenser unit, flat-on, filling the canvas: a beige-and-white metal casing, a big round fan grille of concentric wire rings and spokes taking the left two thirds (the fan behind it dark), a column of horizontal vent slats on the right third, a small faded generic label with no readable brand, a little rust and dirt.` },
  { name: 'vending', size: PORT, prompt: `The front of a Japanese drink vending machine at night, flat-on, filling the canvas: a red body, a big glowing white-lit display window with three rows of invented cans and plastic bottles (no real brands, blank colourful labels), a row of red and blue price buttons with small number squares under the bottles, a coin slot and a return lever on the right, and the dark flap of the collection hatch at the bottom.` },
  { name: 'stair-door', size: PORT, prompt: `A grey painted steel door of a rooftop stairwell, flat-on, in a concrete wall: a flat door with a lever handle, a lock plate, scuffs and rust at the foot; above the door a green illuminated emergency-exit sign with the generic white running-man pictogram and arrow; beside the door a small white wall sign with the kanji 屋上. Spell the kanji exactly.` },
  { name: 'stair-wall', size: SQ, prompt: `A beige painted concrete wall, flat-on: a vertical grey drain pipe with two brackets running down the middle-left, hairline cracks, a little grime and streaks at the top. ${TILE}` },
  { name: 'flyers', size: LAND, prompt: `A patch of a concrete wall covered with many pasted, overlapping rave flyers drawn in manga style, flat-on: cats with headphones, glow sticks, moons, speed lines; invented event names in katakana and English such as "NYAN NIGHT", "猫の集会", "ROOFTOP ALL NIGHT"; torn corners, curling edges and strips of tape. Neon pink, cyan and yellow on black and white paper. No real artists, brands or characters. Text must be legible and correctly spelled.` },
  { name: 'shrine', size: SQ, prompt: `The front of a tiny wooden Japanese rooftop shrine (hokora), flat-on: the lower edge of a small gabled roof with dark tiles across the top, a weathered wooden box with two small closed wooden doors, a white paper zigzag shide hanging above them, and a pair of tiny sake cups on a small ledge in front. Weathered wood.` },
  { name: 'banner', size: 'landscape 3:1, 1536x512 (very wide; if you cannot make 3:1, use 3:2, 1536x1024)', prompt: `A hand-painted cloth banner, flat-on and filling the canvas: slightly wrinkled white cloth with grommets at the corners, huge black brush calligraphy 猫の集会 across the middle, the smaller red words "MOMO RAVE" under it, and a row of black paw prints along the bottom. Spell it exactly: 猫の集会 and MOMO RAVE; no other text.` },
  { name: 'city-a', size: PORT, prompt: `The night facade of mid-rise Tokyo apartment and office buildings, flat-on and filling the canvas: several different buildings side by side, grids of windows, some lit warm yellow and some lit cool white-blue, many dark, air-conditioner units, small balconies with laundry, a rooftop water tank. Dark navy walls. No text. The left edge continues seamlessly into the right edge.` },
  { name: 'city-b', size: PORT, prompt: `The night facade of Tokyo mid-rise buildings, flat-on and filling the canvas: a different set of buildings from a typical back street, window grids lit warm and cool, many dark windows, AC units, balconies, a stairwell with a lit slit window, a vending machine glow at the bottom. Dark navy and brown walls. No text. The left edge continues seamlessly into the right edge.` },
  { name: 'city-c', size: PORT, prompt: `The night facade of Tokyo entertainment-district buildings, flat-on and filling the canvas: tall narrow buildings with grids of lit and dark windows and big vertical neon signs in katakana and kanji glowing pink, cyan and yellow, using only these generic words: スナック, カラオケ, 居酒屋, ラーメン, ホテル. Spell each exactly. Dark navy walls. The left edge continues seamlessly into the right edge.` },
  { name: 'sky', size: LAND, plain: true, prompt: `A night sky drawn the way manga does it, filling the canvas: deep navy, with a gradient screentone of black dots on the navy that is denser at the top and fades out toward the bottom, small white stars, and two or three larger four-point sparkle stars. No moon, no clouds, no text, no border.` },
  { name: 'moon', size: SQ, plain: true, transparent: true, prompt: `A huge full moon drawn in manga style, centred: a pale cream disc with a crisp black ink outline, the maria (dark patches) rendered as screentone dots, a soft halo ring around it made of a thin ring of pale glow. No face, no stars, no text. ${CUTOUT}\n\n${MANGA}` },
  { name: 'train-side', size: LAND, prompt: `The side of one silver stainless-steel commuter train car at night, flat-on, filling the canvas: a coloured stripe (teal) along the body, a row of lit windows with dark silhouettes of standing passengers holding hanging straps, closed sliding doors, rivet lines and grime. Generic: no railway logos, no text.` },
  { name: 'towel', size: SQ, prompt: `A long concert towel laid flat, seen from above and filling the canvas: white pattern on pink, a repeating pattern of cat paw prints and the word NYA in bold rounded letters, a woven border band at both short ends, soft cloth texture. Spell NYA exactly.` },

  // ——— page art ———
  {
    name: 'keyart-p',
    size: PORT,
    plain: true,
    style: MANGA,
    refs: ['photo:momo-face-window', 'photo:momo-walking'],
    prompt: `A colour manga volume cover illustration. ${MOMO}\n\nMomo the cat is a DJ wearing headphones, behind two turntables on a rooftop at night under a giant full moon; a crowd of cats raising their paws and glow sticks in front, speed lines, screentone, bold ink, neon magenta and cyan glow on a night navy sky. The upper third of the picture is calm sky and moon with few details, because a logo is added there later. No text, no letters, no logo.`,
  },
  {
    name: 'keyart-l',
    size: LAND,
    plain: true,
    style: MANGA,
    refs: ['photo:momo-face-window', 'photo:momo-walking'],
    prompt: `A colour manga volume cover illustration. ${MOMO}\n\nMomo the cat is a DJ wearing headphones, behind two turntables on a rooftop at night under a giant full moon; a crowd of cats raising their paws and glow sticks in front, speed lines, screentone, bold ink, neon magenta and cyan glow on a night navy sky. The upper third of the picture is calm sky and moon with few details, because a logo is added there later. No text, no letters, no logo.`,
  },
  {
    name: 'logo',
    size: 'landscape 3:1, 1536x512 (if you cannot make 3:1, use 3:2, 1536x1024 with the lettering centred)',
    plain: true,
    transparent: true,
    style: MANGA,
    prompt: `Title lettering for a manga volume, centred: the words "MOMO RAVE" in bold manga-magazine title lettering (chunky, slanted, white letters with a thick black outline and a hot-pink drop shadow), and under it the words 猫の集会 in smaller black brush letters with a white outline. Spell it exactly: M-O-M-O, space, R-A-V-E, and the five characters 猫の集会. Nothing else: no tagline, no ornament. ${CUTOUT}`,
  },
  {
    name: 'cursor-open',
    size: SQ,
    plain: true,
    transparent: true,
    refs: ['photo:momo-walking'],
    style: 'STYLE: chunky, pixel-art-friendly game cursor: flat cel shading, thick near-black outline, readable when shrunk to 32 pixels. No glow, no drop shadow, no text.',
    prompt: `ONE thing: the white front paw of Momo the cat (a white cat; the attached photo shows him) seen from the palm side, with pink toe beans and a larger pink palm pad, as a mouse cursor. Open: the toes spread, pads out. It reaches in from the bottom-right and points to the top-left, the paw fills most of the canvas, a short bit of white leg is cut off straight at the bottom-right. ${CUTOUT}`,
  },
  {
    name: 'cursor-point',
    size: SQ,
    plain: true,
    transparent: true,
    refs: ['cursor-open'],
    style: 'STYLE: chunky, pixel-art-friendly game cursor: flat cel shading, thick near-black outline, readable when shrunk to 32 pixels. No glow, no drop shadow, no text.',
    prompt: `The attached image is a cursor: a white cat paw seen from the palm side. Draw exactly the same paw (same size, angle, position, colours, outline, style) changed in one way: POINTING, one toe (the index toe) stretched out toward the top-left, the other toes curled in. The tip of that toe is the top-left-most point of the drawing. ${CUTOUT}`,
  },
  {
    name: 'cursor-grab',
    size: SQ,
    plain: true,
    transparent: true,
    refs: ['cursor-open'],
    style: 'STYLE: chunky, pixel-art-friendly game cursor: flat cel shading, thick near-black outline, readable when shrunk to 32 pixels. No glow, no drop shadow, no text.',
    prompt: `The attached image is a cursor: a white cat paw seen from the palm side. Draw exactly the same paw (same size, angle, position, colours, outline, style) changed in one way: GRABBING, all toes curled into a soft round fist holding on, the pink toe beans still partly visible. Its top-left-most point stays where it was. ${CUTOUT}`,
  },

  // ——— record sleeves: one painting per record, square; shown small (the record box, the margin) and as the label on the platter ———
  ...[
    ['rooftop-3am', `A cool cat in round sunglasses lounging on a rooftop air-conditioner unit at three in the morning, one paw holding a canned coffee, the city behind it in pastel city-pop colours (lavender, pink, teal) with a few lit windows, a big crescent moon, an 80s Japanese city-pop record-sleeve mood.`],
    ['water-tank-moon', `A heroic anime-style cat standing on top of a rooftop water tank against a gigantic full moon, a long scarf blowing in the wind, glittering trance-blue light rays and sparkles, the city far below, an epic anisong single-cover mood.`],
    ['maneki-para-para', `Three real cats (animal cats with cat bodies and fur, not people and not cat-girls) in a row on their hind legs, all beckoning with one raised front paw exactly like lucky beckoning cats while they dance in perfect sync, gold coins flying and spinning around them, chrome star bursts, red, gold and hot pink neon light, a shiny 90s para para disco compilation mood.`],
    ['matatabi', `A blissful cat lying on its back floating through a summer night festival, hugging a leafy silver-vine (catnip) branch, eyes closed, paper lanterns, a shamisen and swirling leaves and white blossoms spiralling around it into a psychedelic green, orange and indigo vortex, a wild Japanese festival-trance single-cover mood.`],
    ['last-train-cat', `Seen from behind: one small cat sitting on the edge of a rooftop, tail hanging down, watching the red tail lamps of the last train leave into the distance along curved tracks through a sleeping city, a few stars, deep violet, dusty blue and one warm red glow, lonely and beautiful, an emotional trance single-cover mood.`],
    ['igi-nashi', `A very serious big old cat behind a low table with a gavel in its paw like the chairman of a meeting, stern eyebrows, one paper fan, and behind it a dense crowd of cats all raising one paw high at the same moment, heavy black shadows, blood red and cream, hard speed lines, a pompous official poster gone hardcore-techno mood.`],
    ['nyan-nyan-alert', `A panicking wide-eyed kitten pressing a big red alarm button with both front paws beside an empty food bowl, warning stripes, spinning alarm lamps, a halftone burst behind it, acid yellow, black and hot magenta, a hyperactive anime-techno single-cover mood.`],
    ['nekojita-hardcore', `A cat with its tongue out blowing on a steaming bowl of ramen that is far too hot, flames and steam exploding into speed lines, a keyboard of rave piano keys behind it, hot pink and electric yellow, an extreme hardcore-rave single-cover mood.`],
  ].map(([id, what]) => ({
    name: `sleeve-${id}`,
    size: SQ,
    plain: true,
    style: MANGA,
    prompt: `A square record sleeve illustration in colour manga style, filling the canvas edge to edge. ${what} Bold black ink, screentone, flat colours. No text, no letters, no logo, no border.`,
  })),
]
