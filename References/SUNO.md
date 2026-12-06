# Suno rights and prompt notes (read 2026-12-06)

Everything below was read on suno.com / help.suno.com on 2026-12-06. I looked at pages only; I did not open Create or generate anything. The pricing page loaded inside David's signed-in Chrome (the account page showed the Free plan as "Current Plan"), so the numbers are exactly what his account page shows today.

## Plans (https://suno.com/pricing , redirected to https://suno.com/account)
| | Free | Pro | Premier | Platinum |
|---|---|---|---|---|
| Price | $0 | $10/mo, or $8/mo billed $96/yr | $30/mo, or $24/mo billed $288/yr | $120/mo, or $100/mo billed $1,200/yr |
| Models | free model (v6-mini) | v6 and v6-wild | v6 and v6-wild | v6 and v6-wild |
| Song credits | 50 per day | 2,500 per month | 10,000 per month | 15,000 per month |
| Song downloads | none ("No monthly song downloads") | 20 per month | 60 per month | 120 per month |
| Commercial rights | No | Yes | Yes | Yes |
| Upload audio | up to 8 min | 30 min | 30 min | 30 min |
| Queue | shared, 4 at once | priority, 10 at once | priority, 10 | priority, 10 |
| Extras | | stems (2 types), voices, custom models, add vocals/instrumental | + Suno Studio, advanced stems, 30 min upload | + visual credits |
Notes: credits do not roll over; download credits do not roll over either (https://help.suno.com/en/categories/550145-rights-ownership lists "Do download credits roll over?": no). The account page also showed "Downloads remaining: 2" on David's Free account, possibly a leftover or promo; I did not click it. Paid plans auto-renew; cancel any time.

## Ownership and commercial use
- Terms of Service (last revised Aug 10, 2026, effective Sep 3, 2026), https://suno.com/terms:
  - Free or Basic tier: Suno owns the Output; you covenant to use outputs "only for lawful, personal and non-commercial purposes."
  - Pro or Premier subscriber: Suno assigns its rights in the Output to you (subject to the terms, and with no promise that copyright exists in AI output).
  - Commercial exploitation is allowed only for Output you obtained through a **permitted Download** under your tier's monthly allocation, and "you may not commercially exploit Output that has not been downloaded" through an approved channel.
  - Obtaining a copy any other way (recording, stream ripping) is prohibited; do not remove or alter any fingerprint/watermark/metadata Suno adds (it may mark the tier and whether it was a permitted Download).
  - You may edit/convert format incidentally.
  - Remixes made by others are joint-owned and must stay personal/non-commercial.
  - Do not use Output to build a competing music-generation product.
- Help centre (https://help.suno.com/en/articles/9601601 "What rights do I have with the free plan?"): Free-plan songs are for personal, non-commercial use, cannot be monetised, but can be shared using your Suno link; you can keep them Link-Only or Publish to your page; "use the song in a personal, non-monetizing project."
- https://help.suno.com/en/articles/9602241 "What is non-commercial use?": not allowed to sell or distribute to earning platforms (Spotify, monetised YouTube); "some exceptions may be made on occasion."
- Paid rights article: songs **downloaded while subscribed** get commercial rights; **subscribing later does not give retroactive rights** to songs made on the free plan by default (help centre listing, title "If I subscribe, do I get rights for the songs I made before subscribing?").
- https://help.suno.com/en/articles/2746945: copyright is a separate question; under US law purely AI-made music is not copyrightable; lyrics you write are yours on any plan; Free = Suno owns song, you may use non-commercially; Pro/Premier = you own.
- **Attribution**: I found no attribution requirement in the pages I read (terms, rights articles). Not proven absent: the terms are long; I searched for "attribut" semantics only by reading the IP section. Credit "Music made with Suno" anyway is harmless.

## Can Free songs be used on a non-commercial fan website?
- Likely yes in spirit: the Free licence is "personal, non-commercial, non-monetizing project." A free hobby site with no ads, no sales, no sponsorship, no tip jar fits that wording, and sharing via Suno link is explicitly allowed.
- Two problems: (1) Free has **no download allowance**, so the only compliant way to get a file for self-hosting is the 2 leftover downloads (unclear) or embedding Suno's own player; saving the audio otherwise reads as an unauthorised copy ("stream ripping" banned). (2) "Personal" is arguably narrower than "non-commercial" and the site is public; Suno states this is for personal use.
- Cleanest route for Momo Rave: subscribe to **Pro for one month ($10)**, generate the songs while subscribed, use the permitted downloads (20) for the final stems/tracks, keep the files unmodified apart from format conversion/trim. That gives assigned rights, commercial use, and no watermark conflicts. Songs made earlier on Free do not count; regenerate them while subscribed. If the budget is zero: embed Suno's player (iframe/link) rather than hosting audio, or keep the site personal and unmonetised and accept the grey area.
- I am not a lawyer; this is a reading of the public text.

## Prompt tips for J-core / eurobeat / denpa / future bass
Sources: https://www.creatormusicprompts.com/suno-tags-list (vocabulary list, says Styles are free-form instructions, not a command language), https://sunostyles.com/suno-prompt-library , note.com guides (titles seen in search: "[2026 Latest Edition] The Complete Guide to Writing Suno Style Prompts" by aimusicworks, July 2026; "[The Complete Suno Prompt Guide]" by ai_techlab, Oct 2026) [titles only, not read in full].
Working advice (from the tag list and general practice):
- Style field: pick a small coherent set: genre + tempo feel + 3-4 instruments + vocal type + arrangement; change one variable at a time between runs.
- Useful vocabulary in the list: future bass, melodic drop, vocal-chop drop, vocal chops, glassy plucks, bell synth, arpeggiated synth, supersaw (general), airy/breathy/falsetto/stacked harmonies/gang vocals/call and response, four-on-the-floor, half-time chorus, big chorus, breakdown, beat switch, abrupt stop, loopable ending, "drop at 8 seconds", "no long intro", "no sudden style switch", "seamless loop", "15-second intro".
- Example Style strings to try (mine, untested):
  - Eurobeat/para para: `japanese eurobeat, super eurobeat, 155 bpm, driving four-on-the-floor, bright saw synth lead, octave bassline, female vocal with gang chants, call and response, anthemic chorus`
  - J-core: `j-core, happy hardcore, 175 bpm, kawaii, piano stabs, pitched-up female vocal chops, uplifting, big melodic drop`
  - Denpa: `denpa song, akiba pop, cute off-key vocal, nonsense lyrics, chiptune and supersaw, 160 bpm, call and response`
  - Future bass / kawaii: `kawaii future bass, 140 bpm, wobbly supersaws, vocal chops, twinkly arpeggio, risers, melodic drop`
  - Shibuya-kei intro: `shibuya-kei, 110 bpm, bossa-nova drums, vibraphone, breathy female vocal, retro sampling`
- Structure with Lyrics metatags in the lyrics box: [Intro] [Verse] [Pre-Chorus] [Build] [Drop] [Chorus] [Breakdown] [Outro]; instrument cues in brackets e.g. [Instrumental drop] (common user practice).
- For loops on a website: ask for "loopable ending", "no fade-out", "clean ending", and keep the BPM identical across tracks for easy beat-matching in WebAudio.

## "Meow" vocals
- Suno's own cat collection page says examples include "prompts that use meows as musical" elements, one creator "asks for cat meows as instrumentation": https://suno.com/music-library/collections/cat-songs . Another listing: "Cat Song (meow) by Luna.Ai" shows lyrics with "meow" lines. https://suno.com/song (search result title; page not read).
- Practical: write the meows as lyrics in their own lines: `(meow meow)`, `meow, meow, nya~`, add `cat vocals, meow vocal chops, playful` to Style; repeat "meow meow" as the hook; use `vocal chops` so it gets rhythmic. Results are vocal imitation, not real cat samples; consider layering the CC0 real cat meows from SOUND.md on top for realism.
- A Suno song page was shown in search: "Cat Song (meow) by Luna.Ai" https://suno.com/song  [not opened]; and the Japanese wiki site https://ai.suno.jp/prompt has "meow" prompt searches [not opened].
