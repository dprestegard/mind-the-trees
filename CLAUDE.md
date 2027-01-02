# Mind the Trees

A farce about a Cold War bomber pilot who has to stay low. `PLAN.md` is the plan;
build one milestone at a time and stop for the owner to play it.

Milestones 1 to 3 are built and approved. Milestone 4 (raids 5 to 7, the finale and the
endings) is built and waits for the owner to play it. Milestone 5 is next: Project Pluto.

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
  lose about 1 engine in raid 1, 2 in raids 2 and 3, 2 to 3 in raid 4, about 4 of 8 in raids 5 and 6,
  and about 1 of 4 in raid 7, where the heat is the danger. `raid.mjs` checks it.
- `attack` in a raid's map picks how its silos are bombed (`skip`, `toss`, `string`, `chute`, `chase` or `hot`);
  without it, the bombsight. The phase and mode are called `sight` either way. `skip`
  and `chase` are flown with `flight.step`; the others are aimed (`state.aimed`): the mouse
  places the ring and `flight.guide` carries the bomber.
- `heat.js` knows nothing of raid 7: give it a load (0 to 1) and what is cooling it
  (`cloud`, `lake` or null) each step. The Pluto missile can use it as it is.
- The finale cannot be failed: steering changes the medal and a few jokes, never the
  ending. `ending()` in `campaign.js` picks that from silos popped and aircraft home.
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
Setting `mtt.settings` can be saved by the panel, so clear the `mind-the-trees` entry in
local storage afterwards; the war is saved under `mind-the-trees-campaign`.
