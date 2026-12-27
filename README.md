# 屋上ねこ集会 · Momo Rave

**[▶ Get up on the roof: davidyen1124.github.io/momo-rave](https://davidyen1124.github.io/momo-rave/)** (sound on, the
neighbours will manage)

![Momo the cat, seen from behind at two turntables, holds one paw up to a rooftop full of cats waving glow sticks. The caption says: one paw in the air.](docs/readme/cover.jpg)

At night, neighbourhood cats gather in one place and sit there. Japan has a word for it, 猫の集会, the cat meeting.
Nobody knows what the meetings are about.

It's this. They have a DJ.

Momo plays two decks and a mixer on a Tokyo rooftop, and the night is drawn as a manga while it happens. The panels cut
on the music, the sound effects land on the beat, and a drop gets the whole page. Inside every panel it is still 1996:
chunky cats, wobbly walls and not many colours.

## How to read it

Right to left, like any manga. The big letters are the music.

| It says | It means | What's going on |
| --- | --- | --- |
| ポトッ | DROP | The needle goes down. The meeting is in session. |
| ノリノリ | GROOVING | A tabby has made up its mind about this record. |
| ゴゴゴ | RUMBLE | Something is coming. Momo has one paw on the filter. |
| ドドン | BA-BOOM | It came. |
| ニャー | MEOW | You tapped a cat. |
| キュッ | SQUEAK | You stopped the record. Everybody saw you. |
| シーン | SILENCE | Yes, manga has a sound effect for silence. |

| Page 12: calm | Page 16: suspicious | Page 17: a normal Thursday |
| --- | --- | --- |
| ![Three panels: a calico cat with two pink glow sticks, Momo at the mixer, the moon over the crowd](docs/readme/groove.jpg) | ![A page with black gutters: the night sky, a very large ゴゴゴ, and a close-up of Momo's enormous eyes](docs/readme/build.jpg) | ![Four slanted panels: two tabbies staring, Momo with one paw up between the speakers, the crowd, the moon](docs/readme/screenshot.jpg) |

## Tonight's records

Six songs of our own, in Japanese ([all the words, with a translation](docs/LYRICS.md)). We wrote them. An AI
[sings and plays them](docs/MUSIC.md), because Momo doesn't do vocals.

| Record | What it's about |
| --- | --- |
| Maneki Para Para | The lucky cat isn't waving. It's dancing. |
| Matatabi | Catnip, and why you shouldn't let it choose the destination. |
| Nyan Nyan Alert | An emergency broadcast. Snacks remaining: zero. |
| Igi Nashi! | The minutes of the cat meeting. Item five, baths, has been cancelled. |
| Nekojita Hardcore | The ramen is too hot. Dance until it isn't. |
| Last Train Cat | You missed the last train. Good. |

## House rules

- **He's really mixing.** A knob only turns while a paw is on it. You can grab one too, and he'll have to work with
  what you leave him.
- **RECORDS** lets you ask for a song. He'll play it when he's ready. He's a cat.
- Tap Momo for a shout-out. Tap anyone in the crowd and they'll answer, small cats higher, big cats lower.
- Tap a panel to fill the page with it. **FULL** gives you one camera and the whole screen, keys 1 to 5 change seats, and
  4 is the view from behind his ears.
- One cat is asleep on an air conditioner. It gets up for the drop, has a look, and goes back to sleep. Aim to be that
  cat.

## Run it

```sh
npm install
npm run dev       # http://localhost:5290
npm run check     # the page layouts and the pacing
npm run build
```

Pushing `main` publishes the site to GitHub Pages.

It's a remake of [tomb-raver](https://github.com/davidyen1124/tomb-raver). The 1996 renderer, the decks and the DJ's
brain came from there. The rooftop, the manga and the cats are new.

More: [development notes](docs/DEVELOPMENT.md) · [design](docs/DESIGN.md) · [where the music came from](docs/MUSIC.md)

*The meeting is every night. Minutes are not kept.*
