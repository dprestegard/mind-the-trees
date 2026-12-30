# mind-the-trees
A silly cold war bomber penetration game

## Play

Play it at <https://dprestegard.github.io/mind-the-trees/> in a desktop browser with
WebGL2.

To run it yourself you need Node. From this folder:

```
node tools/serve.mjs
```

Then open http://localhost:8321.

One raid so far, "Telegraph Poles": General Bunting briefs you (Skip if you must),
you plan it on the war-room map, fly it at treetop height, bomb three silos and
come home.

**War room.** Drag the four yellow points to lay your route. Red and dashed circles
are what they can see and shoot with; a "?" is something nobody has been able to
identify. Give each of the three wing aircraft a job, pick a gadget, take off.

| Flying | Does |
| --- | --- |
| Mouse | Steer. Up climbs (there is an invert option) |
| W / S | Throttle |
| 1 / 2 / 3 | Order a wing aircraft |
| Space or click | Drop tinsel (chaff) |
| E | Gadget, if you took the inflatable bomber |
| Q (hold) | Look back |
| M | Sound on or off |
| Esc | Pause, and the "Look and feel" sliders |

| At the bombsight | Does |
| --- | --- |
| Mouse | Move the cross onto the silo |
| Space or click | Let the bomb go, when the dial is green and the sight says DROP NOW |

Missiles cannot steer below 80 feet, and cannot see through hills. If one is
coming and you are high, wait for it, then turn hard.

The plan for the rest of the game is in [PLAN.md](PLAN.md).

## Checks

```
npm test
```
