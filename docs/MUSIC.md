# The music

Two songs, made with [Suno](https://suno.com) on 2026-12-06 in David's account. Their style prompts and their lyrics
(Japanese and English, with the cats' nya nya) were written for this site. Suno made the recordings.

| Record | File | Style | Tempo | Length |
|---|---|---|---|---|
| Para Para Paws | `local/songs/para-para-paws.mp3` | Japanese eurobeat para para, club mix with a drum intro | 156.0 BPM | 3:03, 116 bars |
| Kira Kira Kitten | `local/songs/kira-kira-kitten.mp3` | kawaii future bass, anime rave, J-pop | 156.5 BPM | 2:29, 96 bars |

## What they may be used for

The account is on Suno's **Free** plan, and stays on it. On that plan:

- **Suno owns the songs.** We may use them for **personal, non-commercial** purposes only.
- **Upgrading later doesn't change that.** A subscription started afterwards doesn't license songs that were made on Free.

So this site stays non-commercial and `noindex`: no ads, no sales, no sponsorship, no sign-up. The songs are not
uploaded to streaming services or video platforms and not sold or licensed to anyone. Some summaries of the Free terms
ask for attribution to Suno, so the record box says "Songs made with Suno."

If the site ever needs to be commercial, these two songs have to be replaced. The replacements would come from a paid
plan, made while that plan is active. See Suno's help pages on
[rights with the free plan](https://help.suno.com/en/articles/9601601),
[non-commercial use](https://help.suno.com/en/articles/9602241) and
[subscribing later](https://help.suno.com/en/articles/2425729).

## How the files were got

Each song came through Suno's own **Download** button, as an MP3. That used the Free plan's two permitted downloads. Nothing was
captured from the player's stream. The files stay out of git, in `local/songs/` (`.gitignore`). Copies without
tags are in a draft release that only the publish job can read. `npm run build` copies them into
`dist/songs/` with their ID3 tags stripped, because the tags carry the Suno account name, which never goes on the page.

## How two songs make a set

Both songs are close to 156 BPM, so Momo can always blend one into the other (`src/dj/brain.js`). He plays them back
and forth all night.

- **Each mix is planned against the beat maps** (`src/tracks/*.json`, made with `npm run songs`, sections corrected by
  hand). The new record is let go sixteen bars before the change. The basses swap on the one. The old record leaves
  by one of three routes, chosen fresh each time: a long blend, out by the one, or thrown into the echo.
- **A record that has played already comes back differently.** It is let go sixteen bars before its first drop, so the
  chorus lands on the change.
- **Between mixes he works the records:** the filter wound up through a build, the reverb in a breakdown, the echo on a
  last beat, a paw in the air on the drop.
- **The cats' meows on top are CC0 recordings,** not Suno's.
