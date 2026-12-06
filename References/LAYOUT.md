# Manga slanted-gutter layout rules

Research date 2026-12-06. Reference images (not shipped): `research/manga-pages/` (29 images) and the contact sheet `research/manga-pages/_sheet.jpg`.

## How much to trust this

- Source-backed: reading order, "don't align neighbouring panels' lines", "avoid +", slants used sparingly, horizontal gutters wider than vertical ones, slant = speed/instability.
- Measured by me from the diagrams and one real page (angles, "opposite lean in adjacent tiers", zig-zag). I measured pixel coordinates on the images listed below, so angles are about +-3 degrees.
- Inference (no source says it): the wide-strip templates, and the exact offset numbers.
- No source states "never slant a vertical gutter and put a plumb-vertical one directly below it". The closest are MediBang and the scrapbox note (rules 4 and 5). The recollection about "+" crossings is confirmed; the one about "no vertical gutters aligning across tiers" is confirmed only as "offset them so the order is readable".
- I found no good Japanese source that gives slant angles. All angle numbers below come from pictures.

Lean notation used below: `/` means the gutter's top end is toward the page's right edge, `\` means the top end is toward the left. Angles for vertical gutters are measured from vertical, for horizontal gutters from horizontal.

## Findings (with sources)

### 1. Do slanted horizontal and slanted vertical gutters appear together?

Yes, but one family dominates and the rest stay straight or nearly so.

- GlobalComix's "naname panels" article shows 4 naname page layouts (`gc_naname_04.jpg`, `gc_naname_05.jpg`). In each, 1 or 2 tier boundaries are tilted about 4-6 degrees from horizontal, and the vertical gutters in the tiers touching them are only 0-3 degrees off plumb. Page-wide diagram: https://globalcomix.com/news/details/260/creator-tips-and-tricks-10-more-tips-for-paneling-manga
- MediBang's "use it at one point and it stays memorable" page (`medibang_deformed_page_example.png`) is the clearest good/bad pair. Left (bad): slanted cuts everywhere, "no contrast, fine on the web, hard to read as a book". Right (good): one tier of 3 where a single vertical gutter leans `/` about 16 degrees, a straight full-width horizontal gutter, and a lower tier whose top edge is tilted about 9 degrees while its vertical gutter is almost plumb (about 1 degree). Source: https://medibangpaint.com/en/use/2021/07/7-tips-for-drawing-easy-to-read-manga (the image text is Japanese: 断ち切りを多用するとメリハリがつかない / ポイントで使うと印象に残る)
- Clip Studio's 変形コマ diagram (`clipstudio_149462_05.jpg`, right page) is the only sample that mixes everything: three stacked tiers with tilted horizontal gutters about 4-5 degrees, a vertical gutter in tier 2 leaning `\` about 10 degrees, and one in tier 3 leaning `/` about 11 degrees. Source: https://www.clipstudio.net/oekaki/archives/149462
- The real action page (Dragon Ball Super, Vegeta, `gc_naname_06.jpg`): one big diagonal gutter about 25-35 degrees from vertical separates a tall left panel from two right-hand panels. The horizontal gutter between those two right-hand panels is straight. One strong slant, everything else plumb. Source: https://globalcomix.com/news/details/260/creator-tips-and-tricks-10-more-tips-for-paneling-manga

### 2. What do the vertical gutters in adjacent tiers do?

- Do not align them. MediBang: do not line up the tops and bottoms of neighbouring panels; shift the lines between tiers, because aligned lines make the reading direction unclear. Its diagram (`medibang_align_tops_bottoms.png`) shows a vertical gutter that continues straight through two tiers with the question marks "which first?" and the fix "ライン(line)をずらす". Source: https://medibangpaint.com/en/use/2021/07/7-tips-for-drawing-easy-to-read-manga
- Avoid the + (十字) crossing. A personal Japanese note says: "十字のコマ割りを避けて読む順番分かりやすく", and "高さをずらさないと読む順番が一瞬わからなくなる". It is a personal note, not a publisher rule. Source: https://scrapbox.io/motoso/コマ割り
- A T junction ("blockage", two short panels beside one tall panel) is allowed but is a known weak spot. A study cited there found readers split on which to read first. Fix: stagger, overlap, widen the gutter, or add bubbles/leading lines. Clip Studio calls the three junctions grid (+), stagger (Z-shaped offset, the author's favourite) and blockage (T). Sources: https://globalcomix.com/news/details/249/creator-tips-and-tricks-8-gutters-and-panel-layouts and https://tips.clip-studio.com/en-us/articles/9422
- In the Clip Studio sample with slants in two tiers (`clipstudio_149462_05.jpg`), the two vertical gutters lean in opposite directions (`\` then `/`), so together they form a chevron/zig-zag. They are not parallel and not plumb. Measured, not stated in text.
- So: slanted above and plumb vertical directly below at the same x, which is your current look, is the worst combination. It reads as one broken line. What the references do is either (a) make the lower tier's gutter land at clearly different x, or (b) tilt it too, opposite lean.

### 3. Typical angles (measured)

| Gutter | Observed | Source image |
|---|---|---|
| Tier boundary (horizontal) | 4-9 degrees | gc_naname_04/05, medibang_deformed_page_example, clipstudio_149462_05 |
| Vertical gutter, ordinary | 0-3 degrees | gc_naname_04/05, gc_naname_08 (Yu Yu Hakusho page) |
| Vertical gutter, deliberate slant | 10-16 degrees | medibang page example, clipstudio_149462_05 |
| Climax diagonal | 25-35 degrees | gc_naname_06 (Vegeta) |
| Clip Studio snap angle | 45 degrees | tool default noted in https://tips.clip-studio.com/en-us/articles/9422 |

### 4. How many slanted gutters per page, one direction or mixed?

- 1 to 3 per page. Clip Studio: slants and deformed panels lose effect when overused (多用しすぎると読みづらく): https://www.clipstudio.net/oekaki/archives/151761. MediBang: overuse loses contrast. Mangashed: reserve for climaxes: https://mangashed.com/easy-manga-panel-for-beginners/
- Direction is mixed on pages where more than one vertical gutter is slanted (opposite lean). The tilted horizontal gutters on one page lean the same way, so they stay roughly parallel (both references above). Mangashed: "main diagonal parallel to the action direction, then a second intersecting slant to form wedge/trapezoid spaces".
- The "lightning bolt" is a fair description of `clipstudio_149462_05.jpg`, but I found no source that names it as a rule.
- Slant should match the action direction; speed lines run parallel to the slanted borders (Mangashed).

### 5. Breaking out, overlap, bleed, templates

- Overlapping panel: one panel partly covers another, used for sequence or time skips; overuse confuses. Broken panel: art extends past the border. Source: https://tips.clip-studio.com/en-us/articles/9422
- Bleed (タチキリ): runs off the page edge; use for introductions and climaxes; avoid bleeding toward the binding (ノド) side. Slanted panels are for motion, trapezoids for looking down. Source: https://www.clipstudio.net/oekaki/archives/151761
- Page counts: 4-6 panels per page (scrapbox note above), about 3 panels per tier at most (MediBang), manga page average 6-8 (CorelDRAW, a weaker source).
- Basic templates (GlobalComix "6 basic layouts for 3 panels"): 3 horizontal tiers, 3 vertical strips, 1 wide + 2 below, 2 above + 1 wide, left tall + 2 stacked, right tall + 2 stacked. The slanted variants in `gc_naname_04.jpg` are those same grids with 1-2 gutters tilted and a labelled focus panel (見せゴマ) that is the biggest.
- Gutters: horizontal gutters wider than vertical ones, typically 8-10 mm vs 4-6 mm (Clip Studio, https://www.clipstudio.net/oekaki/archives/149462). Narrow gutters pull the eye to the next panel.

### 6. Reading order constraints

- Right to left, top to bottom: reverse-Z for horizontal tiers, N-shape for vertical strips (`medibang_reading_order.png`, `clipstudio_149462_01/02.gif`). Source: https://medibangpaint.com/en/use/2021/07/7-tips-for-drawing-easy-to-read-manga
- Panels must not reverse the time order (scrapbox note).
- With angled panels the entry point (top-right panel) must be obvious. Source: https://globalcomix.com/news/details/249/creator-tips-and-tricks-8-gutters-and-panel-layouts
- A slanted vertical gutter must never make a lower-left panel look closer to the reader's start point than the panel to its right. Practically: the right panel of a tier must be larger or taller at its top than the left, or at least not narrower where the eye enters (inference).

### 7. Wide pages and spreads

- Layout is judged per spread (two facing pages): a page that looks busy alone can balance against its neighbour. A spread can also cover only the top tier. Source: https://www.clipstudio.net/oekaki/archives/149462
- Spread-size panels are a climax device (https://www.clipstudio.net/oekaki/archives/151761).
- No source covers landscape strips. The wide templates below are inference: treat the strip as the top tier of a spread, rule 4 applied horizontally.

## Rules for the layout engine

1. Slanted gutters: 0-2 per page for 3-4 panel pages, at most 3 for 5-6 panels. At least half the gutters stay plumb or level.
2. Tier boundaries: either straight or tilted 4-9 degrees. If more than one is tilted, all lean the same way.
3. Vertical gutters: 0-3 degrees ("straight"), or 10-16 degrees (slant). 25-35 degrees only for a single big climax gutter, only in a tier of 2 panels, and not combined with any other slant in the same tier.
4. Vertical gutters in adjacent tiers: end points at the shared boundary must differ in x by at least 15-20% of page width, unless both are slanted and lean in opposite directions (chevron).
5. A slanted vertical gutter never has a plumb vertical gutter right under or over it at the same x. Never a +. T junctions are fine when the tall panel is the focus panel.
6. Tilted horizontal and slanted vertical in the same tier is allowed only for the focus tier and only when the slants differ by at least 8 degrees.
7. Horizontal gutters wider than vertical gutters (about 1.6x). A slanted vertical gutter keeps the same perpendicular width.
8. Panels per tier: 1-3; per page: 3-6; the largest panel is the focus panel and gets the most area.
9. Reading order is by the panel's top-right corner: right-to-left in a tier, tier by tier top to bottom. Check this after every re-layout; a slant must not swap two panels in the sort.
10. Every layout is picked from the templates below (with random mirroring only if mirroring keeps rule 6), never composed from independent random cuts.

## Portrait templates (right to left; numbers are reading order)

Legend: `|` plumb gutter, `/` and `\` slanted vertical gutter (lean as defined above), `=` straight horizontal gutter, `~` tilted horizontal gutter (4-9 degrees, which end is lower is noted).

### P1. Three tiers, one slant (MediBang good page)
```
+---------------------------+
|        2   /     1        |   gutter A: / 16 degrees
|           /               |
+===========================+
|            3              |
+===========================+   lower tier: one gutter, | (1 degree), x offset
|     5     |       4       |   from A's x by at least 20%
+---------------------------+
```

### P2. Three tiers, tilted tier boundary
```
+---------------------------+
|            1              |
+~~~~~~~~~~~~~~~~~~~~~~~~~~~+   ~ tilted 5 degrees, right end lower
|     3     |      2        |   | 2 degrees
+---------------------------+
```
Variant: swap which tier is tilted and keep the vertical gutter plumb.

### P3. Two slants, opposite lean (chevron, Clip Studio sample)
```
+---------------------------+
|      2    \     1         |   tier 1: \ 10 degrees
|            \              |
+===========================+
|     4     /       3       |   tier 2: / 11 degrees
|          /                |
+===========================+
|            5              |
+---------------------------+
```
The tier boundary between 1-2 and 3-4 stays straight. The two slanted gutters meet at different x (offset at least 15%).

### P4. Wide top, two below, tilted boundary
```
+---------------------------+
|            1              |
+~~~~~~~~~~~~~~~~~~~~~~~~~~~+   ~ 6 degrees, left end lower
|     3     |      2        |   | 0 degrees
|           |               |
+---------------------------+
```
(GlobalComix naname layout 4.)

### P5. Three panels, climax diagonal (Vegeta page)
```
+---------------------------+
|   \                       |
|    \            1         |
|     \                     |
|  3   \====================+   straight = between 1 and 2
|       \                   |
|        \        2         |
+---------------------------+
```
One tall panel (3) on the left, two stacked on the right, separated by a single `\` gutter at about 25 degrees from vertical. Order: 1 top right, 2 lower right, 3 left. Only slant on the page.

### P6. Five panels, 2 / 1 / 2, one tilted boundary
```
+---------------------------+
|     2     |      1        |   | 0 degrees
+===========================+
|            3              |
+~~~~~~~~~~~~~~~~~~~~~~~~~~~+   ~ 5 degrees, right end lower
|     5    /       4        |   / 12 degrees, x offset from tier 1 gutter
+---------------------------+
```

### P7. Left tall + two right (vertical strip, N reading)
```
+---------------------------+
|           |      1        |
|           |               |
|     3     +===============+
|           |      2        |   one | gutter, 3 degrees; no slants otherwise
+---------------------------+
```
Slanted variant: replace the long | with `\` 12 degrees and nothing else.

### P8. Six panels, 2 / 2 / 2, one slanted tier
```
+---------------------------+
|     2     |      1        |   | at x = 55%
+===========================+
|     4    /      3         |   / 14 degrees, ends near x = 38% (offset)
+===========================+
|     6     |      5        |   | at x = 62%
+---------------------------+
```
Rule 4 holds: tier gutters end at different x. Do not center them all on one line.

### P9. Four panels, 1 / 3 / full-width bleed
```
+---------------------------+
|            1              |
+===========================+
|    4   |    3   |    2    |   all | (0-2 degrees)
+~~~~~~~~~~~~~~~~~~~~~~~~~~~+   ~ 5 degrees, right end lower
|            5              |   bleed panel
+---------------------------+
```

### P10. Five panels, two tilted boundaries, same lean
```
+---------------------------+
|            1              |
+~~~~~~~~~~~~~~~~~~~~~~~~~~~+   ~ 5 degrees, right end lower
|     3     |      2        |
+~~~~~~~~~~~~~~~~~~~~~~~~~~~+   ~ 5 degrees, right end lower (parallel)
|     5     |      4        |   gutters | at x = 40% and 60% (offset 20%)
+---------------------------+
```

### P11. Stair-step action, three slants all `/`
Only for one splash-style action page.
```
+---------------------------+
|        2    /     1       |   / 15 degrees
+===========================+
|      4    /      3        |   / 15 degrees, offset >= 20% from above (parallel, not continuous)
+===========================+
|            5              |
+---------------------------+
```
Parallel slants in adjacent tiers are fine as long as they are offset (they read as speed lines); they are not the same as continuing one line.

## Wide landscape strip (inference from rule 4 and the spread note)

Reading order still right to left. For a 16:9 or wider strip, think of it as a spread: tall vertical gutters can be slanted more because the panels are tall relative to width, but keep angle at or below 16 degrees except for one climax gutter.

### W1. Two panels
```
+------------------------------------+
|        2        \        1         |   \ 12 degrees, single gutter
+------------------------------------+
```

### W2. Three panels, one slant
```
+------------------------------------+
|     3     |      2     /    1      |   | 2 degrees at x = 35%, / 14 degrees at x = 62%
+------------------------------------+
```
Two gutters of different type, never both slanted the same way.

### W3. Three panels, chevron
```
+------------------------------------+
|     3     /     2     \     1      |   / 12 and \ 12: converging toward the top
+------------------------------------+
```
Focus panel 2 is the biggest.

### W4. Two tiers, offset gutters
```
+------------------------------------+
|     2      |         1             |   | at x = 42%
+====================================+
|        4         /      3          |   / 12 degrees at x = 62% (offset 20%)
+------------------------------------+
```

### W5. Two tiers, tilted boundary
```
+------------------------------------+
|              1                     |
+~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~+   ~ 4 degrees, right end lower
|     3      |         2             |   | 1 degree
+------------------------------------+
```

### W6. Five panels, two tiers (3 over 2)
```
+------------------------------------+
|    3    |     2     /     1        |   | at 33%, / 14 degrees at 66%
+====================================+
|        5         |       4         |   | at x = 50% (not equal to either gutter above)
+------------------------------------+
```
Note the lower gutter at x=50% is at least 16% away from both upper gutters.

## Source URLs

- https://globalcomix.com/news/details/260/creator-tips-and-tricks-10-more-tips-for-paneling-manga (naname panels, Yu Yu Hakusho and Dragon Ball Super pages)
- https://globalcomix.com/news/details/249/creator-tips-and-tricks-8-gutters-and-panel-layouts (blockage, gutters)
- https://medibangpaint.com/en/use/2021/07/7-tips-for-drawing-easy-to-read-manga
- https://www.clipstudio.net/oekaki/archives/149462 and https://www.clipstudio.net/oekaki/archives/151761 (Shogakukan manga-school articles)
- https://tips.clip-studio.com/en-us/articles/9422
- https://scrapbox.io/motoso/コマ割り
- https://mangashed.com/easy-manga-panel-for-beginners/
- https://arxiv.org/html/2412.19141v2 (Love Hina page and frame-only page from Manga109, used only as reference images)
