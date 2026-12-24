# MOMO RAVE 屋上ねこ集会

![A manga page drawn live: four slanted panels of a low-polygon Tokyo rooftop at night. Momo, a white cat with a black cap and headphones, throws a paw up at two turntables under a banner reading 猫の集会, while green lasers cross the sky and a crowd of cats waves glow sticks.](docs/readme/screenshot.jpg)

**<https://davidyen1124.github.io/momo-rave/>** (sound on)

Momo the cat DJs a rooftop party for the neighbourhood's cats, and the night is drawn as a manga while it happens:
panels cut on the phrase, screentone and speed lines, katakana sound effects on the beat, a full-page splash on the
drop. Inside each panel it is 1996: a low-polygon roof at console resolution, wobbling textures, 15-bit colour.
Momo plays two decks and a mixer with his paws; a knob only turns while a paw is on it. Pick the next record from the
box, tap him for a shout-out, tap a cat and it meows back.

A remake of [tomb-raver](https://github.com/davidyen1124/tomb-raver): its PS1 renderer, deck engine and DJ brain are
kept, and the place, the page, the music and the characters are new.

## Run it

```sh
npm install
npm run dev       # http://localhost:5290, needs the songs in local/songs
npm run build     # dist/, songs copied in with their tags stripped
```

A push to `main` publishes the site to GitHub Pages (`.github/workflows/deploy.yml`).

The songs are not in git, so a clone builds only once you add your own. [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md) covers the songs, the beat maps, the 3D model
and the art; [docs/DESIGN.md](docs/DESIGN.md) is what the page is meant to be; [docs/MUSIC.md](docs/MUSIC.md) is
where the music came from and what it may be used for.
