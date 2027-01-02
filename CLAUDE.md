# Mind the Trees

A farce about a Cold War bomber pilot who has to stay low. `PLAN.md` is the plan;
build one milestone at a time and stop for the owner to play it.

Milestones 1 to 3 are built and approved. Milestone 4 (raids 5 to 7, the finale and the
endings) is built and waits for the owner to play it. Milestone 5, Project Pluto, is built and approved: the missile (viewer at
`/pluto.html`) and free flight over the capital, with its defences, and the film
round it (`/pluto-flight.html`). Milestone 6, polish, comes next.

## Rules

- Plain JavaScript modules, WebGL2. No build step, no libraries.
- `src/sim` and `src/world` never touch graphics, sound or the page, so they run in Node.
- Items marked *(proposed)* in `PLAN.md` are not the owner's yet: ask before building on them.
- `F:\get-off-my-lawn` (Get Off My Dacha) and `F:\sage` are there to copy from. Never edit them.

## Run and check

- `node tools/serve.mjs`, then open http://localhost:8321.
- `npm test` runs all of the below.
- `node tools/rules.mjs` checks the flight, defence, bombsight and campaign rules on a
  flat test field.
- `node tools/fly.mjs` flies every raid's country with nobody shooting. The steady
  pilot must get through without losing an engine while working the stick; careless
  ones must suffer.
- `node tools/pluto.mjs` flies the Pluto missile with scripted pilots: its own blast must
  never catch it unless it doubles back, the river must cool it, a building must be felt,
  flying low must make new warheads, and a scripted bomber must be able to finish the film.
- `node tools/pluto-war.mjs` flies it against the capital's defences (`-v`, `SEEDS=4`): at least 3
  seconds' warning, straight on is hit, a hard turn on the word is not, and everyone can finish.
- `node tools/pluto-film.mjs` shows the film to nobody (`-v`: line by line): Bunting never says a line
  twice or talks over himself, and the Senate's sums make sense. Its pilots, and those of
  `pluto-war.mjs`, are in `tools/pluto-pilots.mjs`.
- `node tools/raid.mjs` flies whole raids with scripted crews (`SEEDS=16`, `RAID=4` for
  one raid; `steady 'Mole run' 4 -v` for one flight with its events). The steady crew
  wins nearly always by either route, the clumsy one mostly does not from raid 2 on,
  and nothing may hurt with less than 3 seconds' warning.
- `node tools/campaign.mjs` fights whole wars, losses carried over (`SEEDS=32`; `rough -v`
  for one war). The steady crew finishes without flying a raid twice; the rough one (an
  ordinary player) sometimes has to fly the night raid again, and still finishes. Two crews that bomb
  badly are there so that all four endings get reached. This check and `raid.mjs` fly on
  several threads at once (`tools/pool.mjs`).
- `node tools/chatter.mjs` does the same with the radio on: no line twice in a raid,
  and small talk under six lines a minute.
- `node tools/loudness.mjs` renders every sound, tune and voice line: each within 2 dB
  of the target for its type, explosions in at least four versions, never one twice running.

## Where things are

| Path | What |
| --- | --- |
| `src/main.js` | Game loop, modes (title, briefing, warroom, flying, sight, paused, over), controls, what each event sounds and looks like |
| `src/sim/` | `raid.js` ties together flight (`flight.js`, the four bombers in `aircraft.js`), radar, missiles, flak, searchlights and MiGs (`defences.js`), wing and gadgets (`wing.js`), what is coming along the route (`outlook.js`), bombsight (`sight.js`) and the flown bombing runs (`attack.js`, the train in `chase.js`, the fast pass in `hot.js`), the reactor (`heat.js`), the last ride (`finale.js`); hangar, attrition and saving in `campaign.js`; scripted pilots in `autopilot.js` |
| `src/world/` | The maps (`raid1.js` to `raid7.js`, listed in `raids.js`), heightfield, routes, trees and buildings |
| `src/gfx/` | Renderer, shaders, each raid's light (`lights.js`), camera, particles and props, `stage.js` (things that move), `ride.js` (the finale), textures |
| `src/gfx/models/` | B-50, B-47, B-52, X-6, `late.js` (S-200, train, dacha, big bomb and rider), trees, ground objects, war hardware, wing aircraft |
| `src/gfx/pluto.js` | The Pluto missile: its metal, fire and smoke shaders, moving parts and boosters. Model in `models/pluto.js`, its own skins in `pluto-skin.js`. Loaded by the two Pluto pages only |
| `src/gfx/city.js`, `src/gfx/pluto-stage.js` | The capital, its glow and the studio round it; what the viewer and the flight share (target, sky, smoke, last pass) |
| `src/sim/pluto.js`, `src/world/city.js` | Free flight: steering, warheads, blasts, trail, heat, smashing through; the city as boxes on a street grid |
| `src/sim/pluto-defences.js`, `src/gfx/pluto-war.js` | The capital's guns, missiles, searchlights and MiGs: the rules, and how they look. Only when `createPluto` gets `shooting: true` |
| `src/pluto/flight.js` | The film (`pluto-flight.html`): opening, flight, committee; controls, camera, mushroom clouds, instruments, noise |
| `src/pluto/` | `launch.js` (the launch, for film and viewer), `narrator.js` (when Bunting speaks; no page or sound), `screening.js` (countdown, titles, committee room, votes), `record.js` (unlocked, best sum), `studio.js` (the missile viewer, `pluto.html`) |
| `src/sim/pluto-score.js` | What the Senate votes, and for what |
| `src/text/pluto.js` | The HUD's words, Bunting's narration with its ranks, the senators |
| `src/gfx/models/capital.js` | Domes, spires, roofs, trees and the tomato |
| `src/audio/` | Synthesis and levelling (`dsp.js`), sound catalogue, score, mumbled speech; six-bus mixer and players |
| `src/text/` | Every spoken and written line |
| `src/ui/` | Briefing, war room, HUD and navigator's map, bombsight and bombing runs, debrief, the finale and the four endings, tuning panel, and `radio.js`: when the crew speak |

## Conventions

- Radar and missiles read `flight.state.over`, height above the treetops or ground,
  against a line that comes down with speed (`radarFloor` and `flight.state.pace`);
  MiGs, physics and effects read `agl`, height above the ground.
- World axes: x right, y up, z down the map. Metres and seconds. Positive roll
  drops the right wing. The HUD shows feet and knots.
- The terrain mesh and the collision code split each 16 m cell along the same diagonal.
- The scene is drawn small; its alpha channel is the dither strength per pixel.
  Blended things (glass, propeller discs) must leave it alone.
- The sun sits behind the right shoulder so the bomber's shadow falls where you can see it.
- A new sound goes in `SOUNDS` in `src/audio/sounds.js` with a type; the type sets its
  loudness. No falling sine tones in explosions, and nothing may clip.
- `fierce` in a raid's map sets how quick the gunners and missile crews are. How good
  they are is `FLAK`, `CREW`, `SAM` and the `MIG_` numbers in `defences.js`, and `salvo` is
  how many missiles a site throws at a time. Turning when the HUD says so must nearly
  always beat the first S-75, and holding that turn must not beat the second.
- Tune the danger on the `decent` crew, which weaves, hides and breaks on time: it should
  lose about 1 engine in raid 1, 2 in raids 2 and 3, 2 to 3 in raid 4, about 3 of 8 in raids 5 and 6,
  and about 1 of 4 in raid 7, where the heat is the danger. `raid.mjs` checks it.
- `attack` in a raid's map picks how its silos are bombed (`skip`, `toss`, `string`, `chute`, `chase` or `hot`);
  without it, the bombsight. The phase and mode are called `sight` either way. `skip`
  is flown with `flight.step`; the others are aimed (`state.aimed`): the mouse
  places the ring and `flight.guide` carries the bomber.
- `heat.js` knows nothing of raid 7: give it a load (0 to 1) and what is cooling it
  (`cloud`, `lake` or null) each step. The Pluto missile can use it as it is.
- The finale cannot be failed: steering changes the medal and a few jokes, never the
  ending. `ending()` in `campaign.js` picks that from silos popped and aircraft home.
- The street grid is written twice, in `world/city.js` and in `groundFS` in `gfx/city.js`; so is the
  river's curve. Change both. `PLUTO`, `LOB`, `BLAST`, `PAINT`, `SMASH` and `GOAL` in `sim/pluto.js` are the feel;
  `HITS` there and `GUNS`, `SAMS`, `MIGS` and `SIGHT` in `sim/pluto-defences.js` are the danger.
- Each Pluto skin is two pictures: colour, and a chart (red glow, green polish, blue tilt of
  the plate). `uShimmer` in the final pass bends the picture behind its exhaust; the raids leave it at zero.
  So does `uFilm`, the scratches and faded colour of an old print.
- A new raid is a map file added to `raids.js`, a briefing in `text/briefing.js` and a
  title blurb in `main.js`; `RAID_COUNT` in `campaign.js` must match.

## Testing in a browser

`?raid=N` opens any raid with a full hangar and never touches the saved war; use it
for checks. The title screen's debug buttons do the same, straight to the war room.

`window.mtt` is a hook for checks: `startBriefing()`, `openWarRoom()`, `takeOff()`,
`skip(seconds, 'steady')` (also `careful`, `rough`, `clumsy`, `tourist`), `finish()`,
`goTitle()`, `lastBomb()` (the finale), `startEnding('parade')` (or `guests`, `yellow`,
`gardener`), `place({ x, y, z })`, `look(true)`, `view([right, up, ahead])` (a parked
camera, `view(null)` to leave), `state` (the flight), `raid.state`, `campaign`, `mode`,
`info`, `mixer.setMuted(true)`. A key pressed just before `skip` takes effect after it.
The missile viewer has `window.pluto`: `show({ scene, view, heat, skip })` draws one still
picture (`scene`: `night`, `red`, `storm`, `noon`; `view`: `side`, `chase`, `tail`, `mouth`,
`nose`, `back`), `startLaunch()`, `throwOne()`, `run()` to go on.
Free flight has `window.plutoFlight`: `skip(seconds, (state) => stick)` flies at once and holds the
picture, `release()` to go on, `place({ x, y, z, yaw })`, `look(true)`, `restart()`, `state`, `flight`,
`still(seconds)` (the launch), `committee()` then `sit(seconds)`, `takeover()` (skip the opening).
Setting `mtt.settings` can be saved by the panel, so clear the `mind-the-trees` entry in
local storage afterwards; the war is saved under `mind-the-trees-campaign`, and the
best sum for the Pluto film under `mind-the-trees-pluto`.
