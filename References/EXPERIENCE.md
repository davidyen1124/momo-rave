# Experience references (how they move), read 2026-12-06

Honest summary first: I did not find any live example of a real-time 3D scene drawn *inside* re-arranging manga panels. That slot looks empty, which is good for originality. The closest things I found are below; I only describe what I actually saw or read.

## 1. Ponpon Mania (interactive comic, WebGL + GSAP) https://ponpon-mania.com/
Seen in Chrome (I declined the cookie banner; no accounts).
- First seconds: a flat lilac screen, a tiny grey cloud/sheep blob following the cursor, one big pill button "read now" at the bottom, cookie bar. No text wall.
- After "read now": a "Chapters" page: a huge orange-to-pink radial-burst background, album-cover-style comic covers in a 3D carousel (the centre one square and flat, the neighbours tilted in perspective and cut by the screen edge), a black pill music player on the cover ("01. welcome to Marny", prev/next, track time), nav pill "chapters", logo, "about", EN/FR toggle, "support us".
- Interaction: it treats a comic like a record collection: browse covers, play music, pick a chapter. Takeaway for us: **cover-flip chapter picker + music pill + one-button entry**; strong flat colour fields; the cursor as a character.
- Case study (Codrops via daily.dev, 2025-10): "Ponpon Mania: How WebGL and GSAP bring a comic sheep's…" https://daily.dev/posts/ponpon-mania-how-webgl-and-gsap-bring-a-c… (title seen in search; not read in full). Search the Codrops site for the full write-up.

## 2. Kōma immersive manga reader https://readkoma.com/
Read from the page text, not used interactively.
- Pitch: each panel fills the whole screen with a camera move matched to it ("quiet ones drift, fights slam in"), weather crosses in front of the art, a soundtrack runs under it; right-to-left always; two-page spreads rejoined, slanted layouts handled; themes named Aura, Inferno, Sakura, Cold; local-only, free, no account.
- Takeaway: panel-by-panel "camera" over a page is a real, liked pattern. For us the reverse: the live 3D camera is the art, and the page re-lays itself on the phrase. Names to borrow: per-panel camera moves (drift for calm, slam for hits), weather/particle overlay passing over panels (snow, sakura, rain) - we can do it with neon dust and moths.

## 3. ToonLoom "Panels in Motion" https://toonloom.fun/
Read the page text only: search, genre tabs, favourites, history, "full-page comic panels all stay within reach on mobile". A reader app, not an art piece. Takeaway: mobile-first vertical flow with a bottom bar.

## 4. Audio-reactive three.js (technique, not a comic) 
- Codrops, "Creating Audio-Reactive Visuals with Dynamic Particles in Three.js" (2023-12-19) https://tympanus.net/codrops/ (title seen in search; find the article by title). 
- three.js forum: "Audio-Reactive 3D Visualizer: Three.js + Web Audio API" (2026-06-14) https://discourse.threejs.org (title seen).
- Takeaway: use a WebAudio AnalyserNode for bass energy; but for a *scheduled* set we know the beats, so drive visuals from the music clock instead of FFT (tighter).

## Other galleries to browse for panel/comic web layouts
- One Page Love "Comic Style Website Examples" (19 sites listed, e.g. "The Glimmering", "Nodeck", "Farewell Ravi") https://onepagelove.com/tag/comic-style - I only saw the list of names.
- Awwwards WebGL list https://www.awwwards.com/websites/webgl/ - not browsed in detail.
- Reverie "Interactive AI Comics, Drawn Panel by Panel" https://reverie.im/en/interactive-comics (a choose-your-path comic generator; not a visual reference).

## What the first ten seconds of Momo Rave could borrow
1. Black page, one white speech balloon "..." (0-2 s). 2. Tap-to-start in a PS1 font as an onomatopoeia ("ドン" popping in, tap anywhere). 3. Panels slam in from the right (reading order), each live 3D cut. 4. The first beat drops at second ~6 and the layout breaks.
