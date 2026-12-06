# Momo Rave research: manga language, rave culture, setting, PS1 (items 1-4)

Read 2026-12-06. "[src]" = page I opened and read. "[know]" = my own general knowledge, not checked against a page in this session (treat as hints, verify before relying). Quotes are paraphrased.

---
## 1. Manga visual language (coded-ready numbers)

### 1.1 Panel (koma) layout and pacing
Page geometry (analog B4 manuscript; digital copies this):
- Gutter between panels: the common rule is **vertical gap (the space between stacked rows) wide, horizontal gap (between side-by-side panels) narrow**. Number sets seen:
  - hanasakichu (shoujo artist): **5 mm between rows, 3 mm between side-by-side panels**, on B4 paper. https://hanasakichu.com/panel-layout2/ [src]
  - Shogakukan "Manga artist course" via CLIP STUDIO: narrow = **4-6 mm**, wide = **8-10 mm**; the next panel you want read gets the narrow gap so the eye is led; the exception (rows narrow, columns wide) gives a different reading rhythm. https://www.clipstudio.net/oekaki/archives/149462 [src]
  - ANOUE blog: side gap 0.2 (cm-ish units of his own), row gap 0.8 as a "left-right short, top-bottom long" ratio, roughly 1:4. https://anouemang.com/mang-koma [src]
  - So for code: **gutter_x ~ 3-4 mm, gutter_y ~ 5-8 mm**, i.e. about 1 : 1.5-2.5. On a B4 inner frame (~180 x 270 mm, [know]) that is about 1.7% / 2.5% of width/height.
- Panel border line weight: ~**0.7 mm typical** (ANOUE), **1 mm** for panel border vs **0.3 mm** for balloon outline (hanasakichu); rule: border thicker than balloon line (border > balloon > lettering ~0.5 mm). Thicker border if your main line art is thick, so the eye does not cross the border. [src both]
- Panels per page: Shogakukan says max 8, comfortable ~5; ANOUE: <=4 tiers, <=6 panels; and on phones fewer panels read better. Vary panel sizes ("mehari": contrast). [src]
- Reading order: right to left, top to bottom (right-binding magazines). Avoid layouts where you could read 1-3-4 instead of 1-2-3. Plan on the two-page spread (見開き) as a unit. [src]
- Size = importance / emotion: the big panel (大ゴマ) is for where a character's feeling moves, not only for scenery; a location shot is small unless the place matters. [src hanasakichu, Shogakukan]
- Panel shape and time (ANOUE): **wide/horizontal panel = slower, more "ma" (breathing time), scene changes; tall/vertical panel = faster, less pause**. Slanted/irregular panels (変形コマ) = speed, dizziness, fear, and only "when it counts"; Shogakukan: do not overuse. Panels with no dialogue (sky, a still face, a wide room) create "ma". Pause also by leaving empty space in the picture. [src]
- Borderless / bleed panel (断ち切り): the art runs to the page edge, bigger than the inner frame. Two uses: make a picture huge for impact; change the reader's rhythm. On phones many pros use bleed-based layouts. [src ANOUE]. Bleed margin in print ~3 mm (トンボ / 裁ち落とし [know]).
- Black gutters for night / flashback: [know] white gutters are the default; a black or tone gutter or an inverted page signals night, flashback, shock or a dark mood; the white-on-black version of the same layout is a classic "drop" beat. I found no numeric source; treat as a style choice.
- Splash (一枚絵 / 大ゴマ page) and double spread (見開き): one panel fills the page or both pages; preceded by a small-panel run so the size jump lands. [src Shogakukan: judge layout per spread]
- Content note: CLIP STUDIO frame terms: 基本枠 (inner frame), 仕上がり枠 (trim), 裁ち落とし (bleed), ノド (gutter side), 小口 (outer edge). https://tips.clip-studio.com/ja-jp/articles/610 [src]

### 1.2 Screentone (スクリーントーン)
- Dot tone (アミトーン) is labelled "NN線 MM%": e.g. 60L10%. 線数 = lines per inch (lpi), density % = fraction of black in the cell. All real tone is 100% black dots on white/transparent; tone looks grey only by dot size. https://ja.wikipedia.org/wiki/スクリーントーン [src]
- **Standard = 60 lpi (60-70 range)**; commercial manga mostly 60; B5 doujin 60-65; smaller trim or younger readers 70; <=55 starts looking like a pattern (20 lpi is polka dots), >=90 clogs in print. Angle **45 degrees** is the default. Don't mix lpi on one project (moire). https://comicassistant.com/screentone [src]
- Densities: skin/character shadow 10-20% (**60L10% most common**; 15 and 20 next); light tan 5-8%; tan 10%; deep tan 15%; very dark 20-25%. Same source. For night sky/dark rooms: stack 2 layers or go 40-60% [know]; mangadojo also suggests lower lpi for a "heavy" look.
- Types: gradation tone (dots change size, lpi constant), line/万線 tone, sand/砂目 (random dots, no moire, % only), pattern/柄 tone (flowers, sparkles, 光 effects), effect tone (printed speed/focus lines), white tone, CG tone. Overlap two identical-lpi tones shifted = darker; mis-registered dots make moire, used on purpose in focus-line tone. Wikipedia [src]
- Lighting: tone carries shadow on one side of a face/body, the sky, and fog; "sparkle" = pattern tone of stars/glitter or white-dot-on-black. [know]
- Code translation: render halftone with a 45 degree rotated dot grid, cell ~ screen_height/90 to /120 for a coarse look (60 lpi at B4 ~ 0.42 mm cells); keep ONE cell size across the page; use gradient dots for the night sky (big at the top for dark) and 10% dots on the shadow side of cats.

### 1.3 Effect lines (効果線)
Measured on one test face (coverage of pixels by lines): https://manganow.ai/column/manga-effect-lines/ [src]
| Effect | How drawn | Coverage | Meaning |
|---|---|---|---|
| 集中線 focus lines | tapered lines from outside toward a centre, stop at an ellipse around the subject | ~2% (60 lines ~1%, 140 ~2%, 320 ~5%) | "look here", surprise, realisation, punchline |
| ウニフラ (uni-flash) | spikes outward from a circle round the figure | ~8% | bright surprise, crush, idea (also a spiky thought balloon edge) |
| ベタフラ (black flash) | black background, white rays from the subject | ~21% | shock, impact, fear, scene turn |
| 流線 / スピード線 flow lines | parallel to motion; long dense = fast; short sparse = slow; curved = turn | ~7% | running, flying, wind; knock the moving subject out in white |
- Draw centre off-panel-centre; keep lines off faces and balloons; vary length and stop radius; start thick, end thin (入り抜き) so direction reads. Density: dense/thick = pressure, rough/thin = light surprise. 1 effect per page for the main panel; at most 3-4 effect panels per page; **black flash max once per page, 1-2 per one-shot**; always keep panels with no effect lines. https://blog.copainter.ai/manga-kouka-sen-guide/ [src]
- Also: 縦線 (fear lines, vertical hatching over the face = dread), ぼかし for flashback, 点描/飛沫 dots for dust/noise, tone effect lines.

### 1.4 Kakimoji / SFX (描き文字, オノマトペ)
Three classes (serifu.net): giongo (real sounds), gitaigo (states: キラキラ sparkle, シーン silence, ジーッ staring), gijougo (feelings: ドキドキ pounding heart). https://serifu.net/blog/manga-sound-effects [src]
Meanings from sources: ゴゴゴ deep rumble/menace; ドドド pounding, rushing presence; ドン heavy impact / dramatic reveal; バン bang/slam; ドサッ thud; ザーッ rain/static; シュッ whoosh; ハァハァ pant; シーン dead silence; キラキラ sparkle; ピカッ flash; ニコッ smile; ニヤニヤ smirk; ビクッ flinch; ギュッ squeeze; ゴロゴロ rolling / lazing / thunder (also a cat purring, [know] ゴロゴロ is the standard purr); ドキドキ/ドキッ heartbeat; ワクワク excitement; ホッ relief. [src]
Music/crowd/cat set (the first four groups straight from the Copainter sheet [src], rest [know], verify native feel):
- Crowd: ザワザワ murmur, ガヤガヤ chatter, ワァ cheer, ヒソヒソ whispers [src]; ワイワイ cheerful din, ドッ(と) crowd bursts out laughing/cheering, ウォー roar, パチパチ clapping (also sparks) [know]
- Beat / bass: ドン, ズン (low thud, felt in the chest), ドンドン, ズンズン, ドクドク (heart), ズンチャ ズンチャ (oom-pah/four on the floor; reads like a club kick+clap, [know]), ドンッ with っ = cut-off hit, ドドドド rapid; ゴォォ sustained rumble (long ー = lasting sound) [src rules]
- Light: ピカッ flash, キラキラ sparkle, ビリビリ crackle, ギラギラ glare, チカチカ flicker (strobe) [know]
- Cat: ニャー meow, ニャーン, ニャッ short chirp, ミャー kitten/high, フニャ soft, ゴロゴロ purr, シャーッ hiss, スリスリ rub, カリカリ scratch, ペロペロ lick, トコトコ/てくてく walking, ヌッ appears, ピョン hop, ふわっ soft land [know]
- Silence/impact: シーン, ドーン (big boom), ガーン (shock), ズーン (gloom) [src]
Rules for making new ones (Copainter [src]): dakuten ゛ = heavier/rougher/bigger (タッ->ダッ); handakuten ゜ = lighter, bouncy, cute (タン->パン); small っ = clipped; ー long = sustained (ゴォォォ); small kana = weaker/echo (ドォン); **katakana = hard, clear, loud; hiragana = soft, small, personal** (どきどき vs ドキドキ).
Lettering styles: thick angular = hard/heavy; thin round = soft/small; cracked/rough edge = breakage; blurred = distant/muffled; slanted = motion; white lettering on black = quiet menace, night; put SFX near the source, not over faces, max ~2 per panel, outline them and let them overlap the panel border for punch; do not use the plain font, tilt/distort/roughen it. [src]
English editions (serifu.net [src]): three ways: **replace** (English drawn over, for short sounds on plain backgrounds), **subtitle** (Japanese kept, small English gloss beside it, for big sounds that are part of the art), **leave** (untranslated). Official books mix them on one page. For this site: keep Japanese big in the art, add small English gloss ("BOOM-BOOM", "PURR") next to it, as in the "subtitle" mode. Suggested glosses: ズン THUD-THUD, ドン BOOM, ワァ ROAR, ゴロゴロ PURR, ニャー MEOW, キラキラ SPARKLE, シーン (silence).

### 1.5 Balloons (フキダシ)
From ja.wikipedia ふきだし [src] + manga practice [know]:
- Normal: smooth oval/round-rectangle with a tail toward the mouth; tail not needed for off-panel or crowd voices; multiple balloons for one speaker: only the one nearest the head carries the tail, others chain.
- Shout/spiky (ギザギザ/爆発): star/burst outline. Whisper/small voice: dashed or dotted outline, small text [know]. Thought: cloud (Western) or, in Japan, the soft spiky "ウニフラ" outline with no tail; or plain text in parentheses [src for ウニフラ thought]. Narration: rectangular caption box (Western caption boxes), or no box at all, plain text on the art; Japanese often uses vertical narration columns.
- Line weight: border 1 mm vs balloon 0.3 mm (hanasakichu) [src].
- Vertical text (縦書き) right to left; lines in a balloon centred; ruby (furigana) next to kanji; punctuation ！？ in a double !! / !?. English manga keeps balloon shapes but sets text horizontally inside the same shape, usually all caps, small caps italics for emphasis, bold for shout. [know]
- Placement: balloon is the strongest eye-guide, then panel border, character, background, SFX, white space (ANOUE order). Put the first-read balloon at the top-right of its panel. [src]

---
## 2. Japanese rave and club culture (for a cat rave)

Genres, what they are, usual BPM:
| Scene | What it is | BPM | Source |
|---|---|---|---|
| Eurobeat / super eurobeat | Italo/Hi-NRG descendant; Japan-specific production from the 90s (Avex "SUPER EUROBEAT", Initial D, DDR). 1980s originals ~125; Japan-market versions 140+ (often ~150-160) | 125 (80s) / 140-160+ | https://ja.wikipedia.org/wiki/ユーロビート [src] |
| Eurodance | Europop dance, four-to-floor | 120-150 (up to 150 after 1995) | en.wikipedia Eurodance [src] |
| Trance | build/break/drop, snare rolls | 125-150 | en.wikipedia Trance [src] |
| Future bass | wobbly supersaws, vocal chops, risers | 130-175 | en.wikipedia Future bass [src] |
| J-core | Japanese hardcore: high tempos, game/anime samples, kawaii art (DJ Sharpnel pioneer, late 90s; HARDCORE TANO*C label; rhythm games) | roughly 170-250+, speedcore higher [know] | https://en.wikipedia.org/wiki/J-core [src, no bpm in text] |
| Happy hardcore / 4-beat | piano rolls, uplifting vocals, 4/4 kick | ~160-180 [know] | en.wikipedia Happy hardcore [src, no bpm] |
| Denpa song | umbrella for deliberately weird, catchy, off-key, nonsense-lyrics anime-otaku songs | wide, typically 140-180 [know] | en.wikipedia Denpa song [src] |
| Shibuya-kei | 90s Tokyo sample-heavy retro pop (Flipper's Guitar, Pizzicato Five) | ~100-130 [know] | en.wikipedia Shibuya-kei [src] |
| Anisong clubs | anime song DJ nights (mix of the above) | 130-190 [know] | |
Suggested Momo set structure: intro 100-110 (Shibuya-kei), build to 150-160 for main sections; lead tempo ~**150** (works for eurobeat/para para and future-bass half-time at 75).

### 2.1 Para para (パラパラ)
- Synchronised hand/arm routines, one per song, mostly upper body, with a simple left-right "2-step" below; parts of 2-8 beats chained; reminiscent of bon odori and cheer squads. Named parts: 流し (sweep an arm diagonally over 2 or 4 beats), 右/左開き (open one hand to the side in 1 beat), ベイビー (hands high-right and low-left, push back and forth in 1 beat, twice, used on "baby/babe"), シェー (arm S-shape over the head, 1 or 2 beats, used on "shake it/shame on you"). https://ja.wikipedia.org/wiki/パラパラ [src]
- History: mid-80s Kabuki-cho Toa Kaikan junior-high discos ("手話パラ" sign-language-like), late 80s bubble era upscale discos (Aoyama King&Queen, Maharaja Azabu-Juban, staff in black suits invent routines), 1991 Juliana's Tokyo (huge warehouse disco), later Avex pushed routines on video (1990s boom with gals). Four booms. Variants: TechPara, TraPara. Routines "official" vs "maniac". https://en.wikipedia.org/wiki/Para_Para [src]
- For cats: forepaw sweeps, tail-flick as the "baby" part, everybody the same routine (cats copying Momo in sync is the joke).

### 2.2 Wotagei / otagei (ヲタ芸, オタ芸), glow-stick routines
- Fans' choreography with cyalume/penlights at idol/anime/vocaloid shows; people who do it = 打ち師 (uchishi); needs space so done at the back; techniques with names: サンダースネーク (Thundersnake: lightning + snake, straight lines combined with circles), ロマンス (point diagonally up then pull the arm in), マワリ (clap overhead and spin-jump), ケチャ (low stance, arms thrown toward the stage), 地蔵/タイガー (stand still, stare), メリーゴーランド (group circles with left hand up, counter-clockwise, 3-20 people), PPPH (clap "pan-papan" + "hyu" call), ロザリオ, アマテラス, ムラマサ. https://ja.wikipedia.org/wiki/オタ芸 and https://en.wikipedia.org/wiki/Otagei [src]
- MIX = patterned call during intros/instrumental breaks, since ~1993; the long call "tiger, fire, cyber, fiber, diver, viber, jaja" is the famous MIX [know]. Count: moves are tied to the beat of the 8-count phrase; I found no exact count list (marked unknown). Cyalume Dance World Battle 2018/2019 at Kanda Myojin Hall. [src]
- Tutorial videos (look only): https://www.youtube.com/watch?v=RekBmdkW-yU (Thundersnake), https://www.youtube.com/watch?v=hsbPxhrpT0U (basics), https://www.youtube.com/watch?v=1t3Cp6zZ8Ro (OAD). Para para: https://www.youtube.com/watch?v=5aRse3G6hn8, https://www.youtube.com/watch?v=12M1VZ_3NRg
- For cats: glow sticks (or lit toy mice) in paws, Thundersnake as a tail motion, a still "地蔵" cat in the middle of a mad crowd.

### 2.3 Club details [know]
Flyers (B5 black and white photocopy or full-colour A5), "ALL NIGHT" (オールナイト, 23:00-5:00 first-train end), 1drink/2drink ticket + door fee, a wristband, coin lockers and cloakroom, shoe-off no, ID checks at the door, Shibuya/Roppongi/Shinjuku clubs, "ageHa" waterfront all-night venue. Outdoor/rooftop: Tokyo rooftop beer gardens (summer ビアガーデン on department store roofs), small rooftop/unit parties with a DJ on a table; noise complaints to neighbours are the real limit. Moves on a drop: both arms up, jump, cheer "うおー", fist pump to the beat, wotagei Thundersnake bursts, para para arms, glow sticks cross-waved.

---
## 3. The setting: 猫の集会 and a Tokyo rooftop

### 3.1 What people say about 猫の集会
- Real behaviour: cats from one area (地域猫/野良猫) sit in a loose circle or scatter several metres apart, mostly still, from dusk to night or early morning, not only midnight; mutual presence check, keeping bonds in shared feeding areas; at a distance as "manners/personal space"; sometimes mutual grooming for close pairs; a nervous cat may growl "move away" but no fights; by day they ignore each other (solo hunters). Zoologist Tadaaki Imaizumi via sippo (Asahi). https://sippo.asahi.com/article/11928271 [src]
- Places: parks, empty lots, parking lots, shrine grounds, places with hiding spots near; seasons: spring/autumn most; summer for evening cool; winter huddle. Reasons: confirming neighbours, courtship, info swap, evening cool, shared kitten watch, waiting for the feeder, or "just because". If you approach they scatter. https://pet.migi-nanameue.co.jp/column/cat-gathering-explained/ [src]
- **Name collision**: 『猫の集会』 is Makoto Shinkai's 2007 one-minute NHK anime short (cat Chobi, family). https://ja.wikipedia.org/wiki/猫の集会 [src]. Do not use that title or its story; "Cat Meeting" as a generic phrase is fine in-world but we should brand the site Momo Rave.
- Video: https://www.youtube.com/watch?v=sFjmUchWJWY (night park cat gathering), https://www.youtube.com/watch?v=i6v1x8YnX_w (rooftop stray), https://www.youtube.com/watch?v=0V3iw7lgveI [look only]

### 3.2 Tokyo rooftop for a low-poly model [know unless noted]
Props, each cheap in polygons: 
- **Water tank (受水槽 / 高架水槽)**: steel cube/cylinder tank on a steel-frame legs, ladder on the side, sometimes round green FRP; Commons: https://commons.wikimedia.org/wiki/Category:Water_tanks_in_Japan
- **Outdoor AC units (室外機)** in rows: grey boxes with a round fan grille, some with a pipe bundle (wrapped in beige tape) + drain hoses; they hum, a loop for the soundscape.
- **Rooftop shrine (屋上神社)**: Tokyo has many on department stores and small buildings: red torii, small hall, fox statues. Verified examples: Asahi Inari (Ginza 3-8-12; shrine hall on the roof of Daiko Building), Mitsui shrines on Mitsukoshi roofs (Nihonbashi, Ginza), Matsuya Ginza (Ryuko Fudo), GINZA SIX (Kakugo Inari), Ginza Komatsu west building (Miwa shrine, stone as object). https://note.com/travel_mystery/n/nb7d025f219dc [src]. Commons: https://commons.wikimedia.org/wiki/Category:Rooftop_shrines_in_Tokyo , https://commons.wikimedia.org/wiki/Category:Asahi_Inari_Shrine_(Chuo,_Tokyo)
- **Laundry poles (物干し竿 / 物干し台)** and hanging futons/hangers; a stack of plastic planters; folding chairs; buckets.
- **Fences/handrails** (green chain-link or galvanised pipe, knee-high parapet), a metal hatch/roof door with a stair-box (塔屋), antenna masts, parabolic dish, **TV/radio tower in the distance**.
- **Beer crates (ビールケース)** as stage/stool: red/yellow plastic 20-bottle crates stacked 2 high = DJ riser; Commons: https://commons.wikimedia.org/wiki/Category:Beer_crates_in_Japan
- **Neon/signs seen from behind**: rooftop billboard (屋上看板 / 袖看板) with the steel truss and bulb strings, letters mirrored from behind with a bare tube frame and wiring; use a fake shop name only.
- **View**: elevated train viaduct with a train passing (commuter train with lit windows, a lit "last train" sign), level-crossing signal lights and bells (カンカン), traffic signals, **red aircraft warning lights** blinking on towers (slow ~ once/second; do not count on a number), konbini and vending machines glowing below (自販機), utility pole forests with overhead wires, a lit window grid, low clouds with orange city glow (Tokyo night sky is orange-grey, no stars). 
- Cats' reality: they sit on the AC units, tank legs and the parapet; crows (カラス) hold the neighbouring antenna; delivery scooter horns from below.
Photo/reference URLs (Wikimedia Commons categories, CC licences, links only, do not copy into repo):
- https://commons.wikimedia.org/wiki/Category:Rooftop_shrines_in_Tokyo
- https://commons.wikimedia.org/wiki/Category:Water_tanks_in_Japan
- https://commons.wikimedia.org/wiki/Category:Beer_crates_in_Japan
- https://commons.wikimedia.org/wiki/Category:Cats_of_Japan
- https://commons.wikimedia.org/wiki/Category:Feral_cats_in_Japan
- https://commons.wikimedia.org/wiki/Category:Views_from_the_rooftop_of_TOC_Building (Tokyo skyline)
- https://commons.wikimedia.org/wiki/Category:Rooftop_of_Shibuya_Stream
- https://commons.wikimedia.org/wiki/Category:Kabukiza_Rooftop_Garden

---
## 4. PS1-era look, Japanese side

Hardware facts: PlayStation GPU draws ~90,000 textured+lit+Gouraud polygons/s (180,000 textured), 2 KB texture cache, dithering, flat/Gouraud shading, texture mapping; resolutions 256x224 up to 640x240 (progressive) or 256x448-640x512 (interlaced); 24-bit colour is possible but the 3D framebuffer is 15-bit. https://en.wikipedia.org/wiki/PlayStation_technical_specifications [src]. **Affine texture mapping** (no perspective correction) = textures swim and warp on polygons close to the camera, so developers subdivided large polygons. https://en.wikipedia.org/wiki/Texture_mapping (Affine texture mapping section) [src]. No sub-pixel vertex precision (GTE integer coordinates) = vertex wobble/jitter [know].
How the Japanese late-90s games drew anime characters and cities [know, general techniques]:
- Faces: a single small 64x64-ish face texture (eyes + mouth) painted onto a flat, mostly boxy head; eyes/mouth swapped by changing UVs for blinks and speech; huge eyes, hair as a few solid-colour polygons with stripe vertex colour; sprite hands/cut-in portraits during dialogue.
- Bodies: ~200-600 polygons, vertex-coloured, flat shading; costume detail painted in a 128x128 or 256x256 8-bit CLUT texture; no normals; blob shadows as a dark textured quad.
- Cities: boxes with repeated window textures, vertex-colour gradient tinting by time of day, **distance fog fading to a solid colour** (hides the draw-distance pop-in), few billboards for trees/lamps, sprite lens flares and light halos, scanning radar-like overlays; sky as a painted dome or a vertical colour gradient.
- Effects: sprite-based (billboard) particles, additive blended quads for glows, palette cycling, screen flashes, interlaced FMV cut scenes in anime style between 3D scenes.
- UI/fonts: 2D sprite fonts (bitmap, 16x16 or 12x12 kanji/kana, hard-edged), bevelled menu windows with dithered gradients, blue-gray window frames, small blinking arrow for "next", 8-bit colour tables; text boxes with portrait cut-ins; "NOW LOADING" screens; saves to memory card icon with a 16x16 animated icon.
- Pace: 30 fps (often 20-30), 15-bit colour, ordered dither on gradients, no filtering (nearest texture). Matches the site's brief.
Reference videos, look only (never copy): 
- https://www.youtube.com/watch?v=PUL0nlvdeAw ("Japan Only PS1 Games Vol.1", Sean Seanson)
- https://www.youtube.com/watch?v=-AYdO-sycQ0 ("I Played Japan's Strangest PS1 Games")
- https://www.youtube.com/watch?v=DtAKHQhVV98 ("A Look At EVERY Taito PS1 Game")
- https://www.youtube.com/watch?v=7NAFuNOoxro (Gran Doll, PS1 anime game)
- https://www.youtube.com/watch?v=ZK7nvSmfmFw (Geppy-X longplay)
(titles as shown on YouTube search 2026-12-06; I did not watch them through.)
