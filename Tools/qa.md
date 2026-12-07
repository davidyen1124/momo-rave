# Momo Rave: QA checklist

An agent plays the site by this list with agent-device (web-app skill, `references/qa.md`), on the desktop and on the
phone. Each line: what to do → what must be true after. Add a line for every bug David reports; take out lines for
things the site no longer has.

## First ten seconds (every round, desktop laptop size and iPhone portrait)
- [ ] Fresh load → the cover (painting, MOMO RAVE, 屋上ねこ集会, the yellow band) within 3 s; the button reads "Start the set" once the roof and the first record have loaded
- [ ] Start the set → the cover turns away like a page (right to left) onto a manga page of live panels; within ~5 s Momo pulls a record (シュッ), drops the needle (ポトッ), the music starts (ドン), and the top margin names the record

## Core flow (every round, desktop and the iPhone in portrait and landscape)
- [ ] The page re-cuts on the phrase and never sooner than ~12 s after the last page (time it: `wad … wait text "p.N"` page to page); the drop's splash turns to its page after ~6 s; the layout follows the section: calm, verse, build (narrow tilted panels, ゴゴゴ, speed lines), drop (a borderless splash, ドン, focus lines), break (black gutters, シーン)
- [ ] Narration boxes say what he does as he does it ("Takes half the low out of B.")
- [ ] Press and drag a knob or fader in a panel that shows the desk → his paw goes there and turns it, a blue box says "By request: …", the sound changes; let go → he puts it back later
- [ ] Tap a cat in a panel → it meows (heard), jumps, a balloon pops from it
- [ ] Tap Momo → he meows back, a paw goes up, the bell rings (チリン)
- [ ] Tap an empty part of a panel → it fills the page; tap again → back to the page
- [ ] Records → the box lists every record (sleeve, title, style, BPM); pick one → blue box "Requested: … next!", it is marked NEXT, and it is the next one he plays
- [ ] Full → one camera on the whole screen; 1–5 change the camera; Auto → pages again
- [ ] Mute → silence, button pressed; again → sound back
- [ ] A mix: the next record comes out of the box, both decks play, the page splits A / B, the top margin changes to the new record and the chapter number goes up

## Sound
- [ ] Start → music heard on the phone; Mute works; leaving Safari silences it; coming back shows "Tap for sound" and a tap brings it back

## Sizes and poses
- [ ] Desktop laptop / short / wide / narrow: panels, margins and controls fit; nothing overlapping
- [ ] Phone portrait 402×712, landscape 874×340, Duo outer 382×580 / 594×368, inner 669×866 / 951×584: cover and page fit; controls tappable
- [ ] iPhone landscape: controls in the right margin clear of the notch and home indicator
- [ ] iPhone turned mid-set, both ways: the same page re-laid, the music unbroken

## Must never happen
- [ ] A page turned less than ~12 s after the last (6 s after a drop's splash) (`npm run check` plays both records through the director; David, 2026-12-06)
- [ ] A slanted gutter that carries on as the gutter of the tier below, a "+" of gutters, tier lines leaning both ways (`npm run check`, every template at every size; `npm run layouts` to look)
- [ ] Momo sitting, or a stool under him: he stands at the decks on his hind legs, feet on the stage (David, 2026-12-06)
- [ ] Momo built unlike the crowd cats: a bloated trunk, thick legs, sausage arms, a smooth skin while theirs is coarse (he is one of them, bigger and standing; David, 2026-12-06)
- [ ] A cover that stands still once the roof has loaded (it is the game running: Momo, the crowd, the lights, the camera), a band across it, a volume number on it (David, 2026-12-06)
- [ ] The cover not turning on Start, or turning blank (it keeps its last live frame; on the iPhone the turn must be seen, not a still that vanishes)
- [ ] Empty paper below or beside the panels, upright or sideways, on the iPhone or either Duo screen, before or after turning it (David, 2026-12-06)
- [ ] The music stops by itself, or two records play out of time with each other
- [ ] Lettering left on screen from a page that has gone

## Needs the phone or the Mac
- How the music and the meows sound on speakers; frame rate and heat on a real iPhone (six live panels); the keys A, F, 1–5, R, M on a real keyboard; Retina sharpness of the ink on the MacBook
