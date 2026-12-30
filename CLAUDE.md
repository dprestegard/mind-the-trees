# Mind the Trees

A farce about a Cold War bomber pilot who has to stay low. `PLAN.md` is the plan;
build one milestone at a time and stop for the owner to play it.

Milestone 2 (one whole raid, raid 2, briefing to debrief) is built and waiting for
that verdict.

## Rules

- Plain JavaScript modules, WebGL2. No build step, no libraries.
- `src/sim` and `src/world` never touch graphics, sound or the page, so they run in Node.
- Items marked *(proposed)* in `PLAN.md` are not the owner's yet: ask before building on them.
- `F:\get-off-my-lawn` (Get Off My Dacha) and `F:\sage` are there to copy from. Never edit them.

## Run and check

- `node tools/serve.mjs`, then open http://localhost:8321.
- `npm test` runs all of the below.
- `node tools/rules.mjs` checks the flight, radar and bombsight rules on a flat test field.
- `node tools/fly.mjs` flies the country with nobody shooting. The steady pilot must
  get through without losing an engine while working the stick; careless ones must suffer.
- `node tools/raid.mjs` flies whole raids with scripted crews (`SEEDS=8`; `steady -v`
  for one with its events). The steady crew wins nearly always, the clumsy one mostly
  does not, and nothing may hurt with less than 3 seconds' warning.
- `node tools/chatter.mjs` does the same with the radio on: no line twice in a raid,
  and small talk under six lines a minute.
- `node tools/loudness.mjs` renders every sound, tune and voice line: each within 2 dB
  of the target for its type, explosions in at least four versions, never one twice running.

## Where things are

| Path | What |
| --- | --- |
| `src/main.js` | Game loop, modes (title, briefing, warroom, flying, sight, paused, over), controls, what each event sounds and looks like |
| `src/sim/` | `raid.js` ties together flight (`flight.js`), radar, missiles and flak (`defences.js`), wing and gadgets (`wing.js`) and bombsight (`sight.js`); scripted pilots in `autopilot.js` |
| `src/world/` | The raid's map (`raid2.js`), heightfield, trees and buildings |
| `src/gfx/` | Renderer, shaders, camera, particles and props, `stage.js` (things that move), textures |
| `src/gfx/models/` | B-50, trees, ground objects, war hardware, wing aircraft |
| `src/audio/` | Synthesis and levelling (`dsp.js`), sound catalogue, score, mumbled speech; six-bus mixer and players |
| `src/text/` | Every spoken and written line |
| `src/ui/` | Briefing, war room, HUD and navigator's map, bombsight, debrief, tuning panel, and `radio.js`: when the crew speak |

## Conventions

- World axes: x right, y up, z down the map. Metres and seconds. Positive roll
  drops the right wing. The HUD shows feet and knots.
- The terrain mesh and the collision code split each 16 m cell along the same diagonal.
- The scene is drawn small; its alpha channel is the dither strength per pixel.
  Blended things (glass, propeller discs) must leave it alone.
- The sun sits behind the right shoulder so the bomber's shadow falls where you can see it.
- A new sound goes in `SOUNDS` in `src/audio/sounds.js` with a type; the type sets its
  loudness. No falling sine tones in explosions, and nothing may clip.
- `fierce` in `raid2.js` sets how quick the gunners and missile crews are.

## Testing in a browser

`window.mtt` is a hook for checks: `startBriefing()`, `openWarRoom()`, `takeOff()`,
`skip(seconds, 'steady')` (also `careful`, `clumsy`, `tourist`), `place({ x, y, z })`,
`look(true)`, `view([right, up, ahead])` (a parked camera, `view(null)` to leave),
`state` (the flight), `raid.state`, `mode`, `info`, `mixer.setMuted(true)`. A key
pressed just before `skip` takes effect after it. Setting `mtt.settings` can be saved
by the panel, so clear the `mind-the-trees` entry in local storage afterwards.
