# Drone Lisbon

Fly a small camera drone over Lisbon in the browser: real roofs, real hills, trams on their real lines. No install, works on phones too.

**[Play the centre](https://drcollect.github.io/drone-lisbon/)** · **[Play Belém](https://drcollect.github.io/drone-lisbon/?place=belem)**

Drone Lisbon is based on [Bike Lisbon](https://github.com/drcollect/bike-lisbon), which is open source. The city, its people, trams, sights and stories come from there. The drone, the way it flies, its cameras, the ring races and the view from above are new.

| Centre | Belém |
|---|---|
| [![The Baixa from above](docs/centre.jpg)](https://drcollect.github.io/drone-lisbon/) | [![Mosteiro dos Jerónimos from the air](docs/belem.jpg)](https://drcollect.github.io/drone-lisbon/?place=belem) |
| [![Lisbon at night](docs/night.jpg)](https://drcollect.github.io/drone-lisbon/?hour=22) | [![Ring race](docs/race.jpg)](https://drcollect.github.io/drone-lisbon/?race=roofs) |

[![Rabugento, a shaggy troll with chimneys for horns, climbs over the snowy roofs of the Baixa after the drone](docs/christmas.jpg)](https://drcollect.github.io/drone-lisbon/?christmas)

- **Centre** (3.5 × 3.25 km): Santos and Cais do Sodré to Alfama, and up to Marquês de Pombal and Graça.
- **Belém** (2.75 × 2 km): the monastery, the tower, the riverside past the MAAT, and up to Restelo and Ajuda.
- The drone hovers by itself when you let go. Calm mode is easy and brakes for walls, sport is twice as fast.
- Two views: from behind, and through the drone's own camera, which tilts from straight down to a little above the horizon.
- Find 66 sights and photograph them. Your photos fill the sights book and become postcards.
- Land on a tram, a car or a tuk-tuk and ride along on its roof. Climb to fly on.
- Three ring races over the roofs, against a yellow drone that flies your best time or a friend's.
- Christmas in Lisbon: snow on the roofs, lights across the streets, a tall tree, and Father Christmas on his sleigh. He has lost seven presents over the city. Find them before Rabugento finds you: a grumpy troll, 28 metres tall, who climbs over the roofs, throws snowballs and takes your drone for a mosquito.
- Fly with friends: whoever opens your link is in the same Lisbon, up to eight drones. Race each other through the rings, play catch over the roofs, or see who finds a sight first.
- "Fly for me" takes you to any sight. 20 street stories wait for those who come down to the street.

## Start anywhere

Add `?at=` to the address and the flight begins there. Belém is found by itself, no `place=` needed.

| Link | Begins |
|---|---|
| [`?at=Rua Augusta`](https://drcollect.github.io/drone-lisbon/?at=Rua%20Augusta) | in a street, one of about 1,250. Accents, house numbers and small typing mistakes do not matter |
| [`?at=Elevador de Santa Justa`](https://drcollect.github.io/drone-lisbon/?at=Elevador%20de%20Santa%20Justa), [`?at=Alfama`](https://drcollect.github.io/drone-lisbon/?at=Alfama) | in front of a sight, or above a part of town |
| [`?at=38.7107,-9.1370`](https://drcollect.github.io/drone-lisbon/?at=38.7107,-9.1370) | at coordinates, latitude first, as map sites copy them. `?lat=38.7107&lon=-9.1370` works too |
| [`?at=random`](https://drcollect.github.io/drone-lisbon/?at=random) | at a random place |

It goes together with the others: `&christmas`, `&hour=20.8` (time of day), `&y=60` (metres above the ground), `&yaw=90` (heading in degrees, 90 is east).

## Fly with friends

"Fly with friends" on the start page, or I while flying, makes a link. Whoever opens it begins beside you. Everybody has a colour and a name, an arrow shows where the others are, and "Fly there" in the list brings you to them. Time of day and weather are the same for all. There are no accounts, no chat and no list of rooms.

With friends in the room, J (or "Play") offers games. The others are asked first, and whoever comes along is flown to the start.

| Game | How it goes |
|---|---|
| Ring race | One of the courses for a single drone, everybody at the same start. You see your place and how far you are behind at every ring. A missed ring costs five seconds. When the first one is home, the others have one minute left |
| Catch | Three minutes in a field 380 metres wide. One hunts, and whoever is touched by the red ring hunts next. The ring grows from 4 to 30 metres while the hunt goes on. Whoever hunts the least wins |
| First to find it | Five sights, one after the other. You see the picture and the name, not the way. After half a minute you read how far it is, after a minute an arrow helps |

At Christmas snow and lights stay during a game, and Rabugento takes a break.

Every game flies its own drone and sends its position ten times a second; the others see it 0.15 to 0.7 seconds later, depending on the line. A small server (`rooms/`, for Cloudflare Workers) passes that on. It keeps time of day, weather and place of a room, and forgets them ten minutes after the last one has left. Names and positions are only passed on; a name is gone when its player leaves. Only while a game is on does it also keep who plays and how it stands. The game shows the button only if it knows the address of such a server (`src/net/where.js`), and the server lets in only the pages named in `rooms/wrangler.toml`. For a copy of your own, change both and run `npx wrangler deploy` in `rooms/`. On your own computer the game looks for a server on port 5340:

```bash
npm run rooms
```

## Run it

```bash
npm install
```

```bash
npm run dev
```

Then open http://localhost:5310. `npm run build` writes a static site to `dist/` that any web host can serve.

| Key | Does |
|---|---|
| W A S D | fly forwards, left, back, right |
| ← → | turn |
| ↑ ↓ (or Space, Ctrl) | climb, sink |
| Shift, F | fast while held, sport on or off |
| Q E, mouse | tilt the camera |
| C | from behind, or through the drone's camera |
| P | take a photo and turn it into a Lisbon postcard |
| L | sights book: what you have found, what is left, and a flight to the next one |
| J | ring race, or with friends: play together. During a game, twice: leave it |
| H | Christmas on or off |
| I | fly with friends: link, names, who is where |
| G, N | fly for me, next sight |
| M, T, O | map, time of day, weather |
| X, V | sound on or off, picture sways or stays steady (both remembered) |
| R | put me back in free air |

Phones have two thumb sticks: left flies, right turns and climbs. A gamepad works the same way: left stick, right stick, shoulder buttons tilt the camera.

## How it is made

The city is the one of Bike Lisbon; its README explains how the map tables, textures and models are made (`pipeline/`, `tools/bake_*.mjs`).

- `src/sim/drone.js`: how the drone flies, at 120 steps a second. `solid.js`: everything it can bump into, taken from what is drawn. `pilot.js`: "Fly for me". `course.js`: the ring courses. All of it runs without a browser.
- `src/render/craft.js`, `src/models/drone.js`: the drone and its two cameras. `src/controls.js`: keys, thumb sticks, gamepad. `src/rings.js`: the races.
- `src/render/citylights.js`: the street lamps of the whole city, for the view at night.
- `src/render/`: materials, sky, tiles, street furniture, people, traffic, far shore. `src/place.js`: the two places. `src/at.js`: where a link begins, `src/streets.js` its list, written by `tools/streets.mjs`.
- `src/sights.js`: the sights to find and their book. `src/photo.js`: the camera and the postcard. Both keep everything on the player's device.
- `src/xmas/`: the Christmas mode, loaded when it is first wanted. `mode.js` is the game, `troll.js` what Rabugento does and `trollmodel.js` how he is built, `santa.js` the sleigh, `deco.js` lights and tree, `noise.js` the sounds, `music.js` the orchestra: seven real recordings that change on the beat with what happens (`score.js` holds the beats). The character and his story were made for this game.
- `src/net/`: flying together, loaded when it is first wanted. `wire.js` what is sent, `link.js` the line to the server, `track.js` where another drone is right now, `mates.js` how it is drawn, `friends.js` the room and its card, `games.js` the games, `rules.js` their rules, which the server uses too, `words.js` small helpers. `rooms/worker.js` is the server.
- `CONVENTIONS.md`: axes, headings and units. `public/world-format.txt`: the map files.

## Test it

These run without a browser. `PLACE=belem` in front tests Belém.

| Command | Checks |
|---|---|
| `npm run robot` | flies to every sight and lists bumps, crashes, flights through walls and getting stuck |
| `node tools/bump.mjs` | the drone stops at every wall that is drawn, and only there; crashes, roofs, ceiling, edge |
| `node tools/course.mjs` | every ring course is clear |
| `node tools/track.mjs` | how evenly another drone is followed, on good and bad lines |
| `node tools/rules.mjs` | the rules of the games with friends |
| `node tools/rooms.mjs` | the room server: joining, names, a full room, rude guests, a race (needs `npm run rooms`) |

These open the game in Chrome while `npm run dev` runs.

| Command | Checks |
|---|---|
| `node tools/ui.mjs` | clicks through everything on a computer, a phone upright and a phone sideways |
| `node tools/ride.mjs`, `node tools/ride2.mjs last` (or `long`, `leave`, `street`) | lands on moving trams and cars, rides along and takes off again |
| `node tools/race.mjs` | flies every race with stick and keys, calm and in sport |
| `node tools/at.mjs` | links with `?at=`: names in many spellings, coordinates, and free air at every start |
| `node tools/xmas.mjs` | plays the Christmas mode from the first present to the ear muffs |
| `node tools/together.mjs` | two browsers and six scripted players in one room (needs `npm run rooms`) |
| `node tools/play.mjs` | two browsers and a scripted player race, play catch and look for sights (needs `npm run rooms`) |
| `node tools/tales.mjs` | visits every street story |
| `node tools/sound.mjs` | loudness, peak and spectrum of the sound mix |
| `node tools/pad.mjs` | a gamepad: sticks, triggers, buttons |
| `node tools/speed.mjs "query" …` | how long a picture takes and how evenly they come |
| `node tools/look.mjs out.png "query" …` | takes pictures, several on one sheet |

These need `npm run build` and `npm run preview`: `node tools/cold.mjs "query" …` (a first visit with nothing in the cache), `node tools/load.mjs` (slow connections), `node tools/firefox.mjs`, and `node tools/browsers.mjs WebKit` (Safari's engine, on a Mac). `node tools/live.mjs <address>` opens a published copy like a first-time visitor.

Page options: `christmas`, `x`, `z`, `y` (metres above the ground), `yaw` (degrees, 0 = north), `tilt`, `cam` (0 behind, 1 drone camera), `hour`, `auto`, `q` (detail), `dpr`, `view=x,y,z,x,y,z`.

## Known limits

- The centre and Belém are separate maps. The 3 km between them are missing.
- The city was built to be seen from the street. Courtyards and the backs of houses are simple, and beyond a few hundred metres there are no people and fewer cars.
- The landmarks were compared with photographs, but they are simplified models.
- Bridges and underpasses are drawn at ground level.
- Flying together, people, cars and trams differ from player to player: a friend who rides on a tram seems to float. Christmas is not shared yet either.
- Façades follow Lisbon's building types, not photographs. Nearly all shop names are invented; Pastéis de Belém and A Brasileira appear under their real names.
- This is a game. Flying a real drone over Lisbon needs permission.

## Licences

- **Map tables** in `public/world/` and `public/world_belem/`: © OpenStreetMap contributors, Overture Maps Foundation. They are a derived database under the [Open Database Licence 1.0](https://opendatacommons.org/licenses/odbl/1-0/). Use them, name the source, and share changed versions under the same licence.
- **Ground heights**: Portugal's laser survey (DGT, MDT-2m, 2024), CC BY 4.0, changed.
- **People, plants, surfaces, libraries**: see [THIRD_PARTY.md](THIRD_PARTY.md) and the [credits page](https://drcollect.github.io/drone-lisbon/credits.html).
- **The Christmas music** in `public/music/`: two recordings are in the public domain, five by the Seoul Philharmonic Orchestra are CC BY-SA. If you change those five or cut them into a film, name the orchestra and keep the licence. See the credits page.
- **The code and the 3D models made for this project**: [MIT](LICENSE). The outlines and positions taken from the map stay under the ODbL.

This project has no connection with GIRA, EMEL, Carris or the city.
