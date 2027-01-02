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

Four raids so far. For each one General Bunting briefs you (Skip if you must), you
plan it on the war-room map, fly it at treetop height, bomb three silos and come
home.

| Raid | You fly | What is new |
| --- | --- | --- |
| 1. Milk Run | B-50 | Low flying, border radar, guns, the bombsight |
| 2. Telegraph Poles | B-50 | Big missiles (S-75), the jammer, skip bombing |
| 3. Fast Company | B-47 | Short missiles (S-125) that see into the hedges, the radar hunter, toss bombing |
| 4. Lights Out | B-47 | Night, searchlights, MiGs, mist, the decoy and the fighters, a string of bombs |

**The war.** You have ten wing aircraft for all of it, and only a few replacements.
A lost aircraft is gone for good; its crew parachutes and sends a postcard. Pop at
least one silo and you move on, even if you do not get home; pop none and you fly
the raid again, short of what you lost. The browser remembers where you are.

To try any raid with a full hangar, and leave your own war alone, press one of the
debug buttons on the title screen, or add `?raid=3` (or 1 to 4) to the address.

**Warnings.** The navigator calls each gun, pole and searchlight about twenty seconds
before it can reach you, and the bar at the top has a tick for each (grey: nobody
knows what it is). A wing card lights up when pressing its key would help, from the
navigator's call until you are past. Press early and the aircraft waits until their
radar starts locking (the hunter also goes for a gun or searchlight just before you
reach it); press again to call it off. Fighters go at once, as nothing calls a MiG
ahead of time. Press late and it still counts: the decoy
pulls a missile already in the air, and a radar switches off the moment the hunter
sets out.

**War room.** Drag the four yellow points to lay your route. Red and dashed circles
are what they can see and shoot with; a "?" is something nobody has been able to
identify. Give each of the three wing aircraft a job, pick a gadget, take off.
Yellow dots are searchlights and white patches are mist.

| Flying | Does |
| --- | --- |
| Mouse | Steer. Up climbs (there is an invert option) |
| W / S | Throttle. The faster you go, the lower radar sees you |
| 1 / 2 / 3 | Order a wing aircraft |
| Space or click | Drop tinsel (chaff) |
| E | Gadget, if you took the inflatable bomber |
| Q (hold) | Look back |
| M | Sound on or off |
| Esc | Pause, and the "Look and feel" sliders |

**Bombing.** Each raid is bombed its own way. Nothing can stop an engine during the
attack, and the bombardier says when.

| Raid | How | What you do |
| --- | --- | --- |
| 1 | The bombsight | Mouse moves the cross onto the silo; let go when the dial is green |
| 2 | Skip it in the door | Stay low, put the ring on the door, let go. Too high and it clangs off the roof |
| 3 | Toss | Line the waiting ring up, click (or pull the mouse up) when told, click again as the ring walks onto the silo |
| 4 | String | One press starts a row of bombs; hold the ring on the three silos while they fall |

The ring on the ground is where a bomb let go now would land: green means go. Space
or click drops. On raid 2 you fly the run yourself; on 3 and 4 the mouse moves the
ring and the bomber flies itself at a steady speed.

| Threat | What helps |
| --- | --- |
| S-75, the telegraph pole | Get under the line on the altimeter, or behind a hill. If you are high, wait, then turn hard, once for each missile: they come in twos, and in threes from raid 3 |
| S-125, the short pole | It sees far lower than the altimeter's line: put a hill between you, or send the radar hunter |
| Flak | Go around it, silence it, or cross its reach quickly and weave hard. Small wiggles do not fool the gunners |
| Searchlight | Turn out of the beam, or hide in the mist. Guns are nearly blind to the unlit |
| MiG | Turn hard as he opens fire, not before; he may come round once more. Or send the fighters, or drop below 90 feet |

**Radar and trees.** Radar cannot tell a bomber from a tree, so it measures your
height from the treetops around you, or from the ground where there are none. Skim
over a wood and you are hidden; over the fields, come down again. Speed counts too:
flat out you are seen from about 60 feet up, cruising from 85, and crawling from
115. The altimeter shows the height the radar reads and where that line is now.
A missile site remembers you for a few seconds after you drop out of sight, and a
missile in the air takes over a second to give up, so stay down once you are down.
MiGs use their eyes, so for them only the ground counts.

The plan for the rest of the game is in [PLAN.md](PLAN.md).

## Checks

```
npm test
```
