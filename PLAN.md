# Mind the Trees: game plan

A farce about a US bomber wing sent, for no sane reason, to flatten General Pomidorov's missile silos. It is the other side of the hill from *Get Off My Dacha*: his S-75s, S-125s and S-200s now point at you.

Plan the raid on a war-room map, then fly the lead bomber through it at treetop height.

Status: **milestones 1 to 4 built**, 1 to 3 approved. **Milestone 5 built and approved**: the Pluto missile (`pluto.html`) and free flight with the capital's defences are played, and the owner finds it fun; the film round it (`pluto-flight.html`) has been watched and needs no changes. Written 2026-12-29; bonus level added 2027-01-01. All numbers are starting values for tuning.

Earlier games to read first (copy from them, never edit them):
- *Get Off My Dacha*: `F:\get-off-my-lawn`. The game is `play/index.html`; its `CLAUDE.md` has a code map and the owner's feedback.
- *SAGE*: `F:\sage`. The gun camera look is in `explorations/intercept-3d`.

## Decided in the interview

| Topic | Decision |
|---|---|
| Core loop | Plan the route and package, then fly lead with the wing following orders |
| Side | US wing against Pomidorov, in the world of *Get Off My Dacha* |
| Structure | Short campaign with attrition, about 45 to 60 minutes |
| Tone | Farce. Nobody dies |
| Premise | Fully authorised doctrine gone mad; each briefing more unhinged than the last |
| Flight | A wide corridor along your planned route, always moving forward |
| Lead aircraft | Changes through the campaign, ending with an atomic-powered bomber |
| The drop | A bombardier's sight for about 10 seconds |
| Voices | Synthesised mumble with captions |
| Music | One march in many disguises |
| Controls | Mouse and keyboard on desktop |
| Bonus level | Fly a nuclear ramjet missile around Pomidorov's capital, in a film Bunting made for Congress (decided 2027-01-01) |
| Look | Low-poly 3D like *Strike Commander*, with better textures and models; dithered, but less than Dacha |
| Sound | Dacha's fidelity, more variety, a much more even mix |

Items marked **(proposed)** below came from the plan's author, not the owner, who has seen them but not commented. Check before building anything large on them.

## The one idea that holds it together: height

- **High**: smooth, fast, a lovely view. Every radar in the country can see you.
- **Low**: missiles lose you behind hills and hedges. There are trees.

Every defence, aircraft and wing order changes how high you can afford to be. If a feature doesn't touch that choice, it probably doesn't belong.

**Trees are the running gag and a real mechanic.** Brush the treetops and you scrape off speed and collect foliage. A whole pine can wedge in a wing and drag you sideways until you shake it off. Hit a trunk or a hill squarely and you lose an engine. The navigator says "mind the trees" more tightly each time.

## A raid, start to finish (6 to 8 minutes)

1. **Briefing (30 s, skippable).** The commander explains the threat with a pointer and a slide projector.
2. **War room (1 to 2 min).** Three decisions, all on one map:
   - *Route*: drag up to four waypoints. Known missile rings, radars and flak are drawn in; some are only a "?".
   - *Wing*: fill three slots from the hangar.
   - *Gadget*: one per raid, such as extra chaff or an inflatable bomber.
3. **The run (3 to 4 min).** Border radar, then the missile belt, then the silo field. What you meet follows from the route you drew.
4. **The sight (about 10 s per silo).** See below.
5. **Out (about 60 s).** Everyone is awake now. Shorter, faster and louder than the way in.
6. **Debrief.** Bomb-camera film, losses, a medal of doubtful value, and a postcard from anyone captured.

### The sight
- The picture becomes a round bombsight, and the bombardier goes very calm.
- Silo lids open and close on a visible rhythm. A bomb on a closed lid bounces off with a *bong*.
- You steady the aircraft against flak and wind, then release so that the bomb arrives while the lid is open.
- A good hit pops the missile out like a champagne cork; it wobbles up, thinks better of it and falls over. The crew run for it in their underwear.

## Aircraft

Each one solves the last one's problem and brings a new one. An aircraft you have moved on from stays useful in the wing.

| | Lead aircraft | Raids | Feels like | Its problem |
|---|---|---|---|---|
| 1 | B-50, four propellers | 1, 2 | A sturdy old bus that turns tightly | Slow: every missile gets a long look |
| 2 | B-47, six jets | 3, 4 | Quick and slippery | Throttle answers late; turns wide |
| 3 | B-52, eight jets | 5, 6 | A flying apartment block with three bombs | Its wingspan does not fit between the trees |
| 4 | The atomic one | 7 | Absurdly fast, never needs to land | Speed builds heat, and heat upsets the bombs. Cool off in clouds and over lakes |

**Wing roles**, ordered with keys 1 to 3. Each has an effect you can see at once:

- **Jammer**: the purple gramophone aircraft from Dacha, now on your side. While it plays, locks are slow and missiles wobble.
- **Radar hunter**: dives on one emitter. Pomidorov may switch his radar off in time.
- **Decoy**: tows something large and inflatable that missiles prefer to you.
- **Fighters**: keep the MiGs busy.

## Defences

These follow Dacha's rules seen from the other end, so its players already know the weaknesses.

| Defence | Beaten by | First raid |
|---|---|---|
| Border radar | Staying below its line of sight behind hills | 1 |
| Flak | Going around it, or not flying straight | 1 |
| S-75: huge blast, cannot reach low | Getting low, or a hard turn late in its flight | 2 |
| S-125: short range, reaches nearly to the ground | Breaking its lock behind a hill; the radar hunter | 3 |
| MiGs and searchlights | Fighters, cloud, staying dark | 4 |
| S-200: enormous range, hopeless against low or near targets | Diving under it; the jammer | 5 |

Every shot is announced (a caption, a sound and a visible trail) at least 3 seconds before it can hurt you.

## Campaign: seven raids

| # | Raid | New | The commander's reason |
|---|---|---|---|
| 1 | Milk Run | Low flying, flak, the sight | They have dandelions, and rockets to put them in |
| 2 | Telegraph Poles | S-75, jammer | We face a dandelion gap |
| 3 | Fast Company | B-47, S-125, radar hunter | Crabgrass has been mentioned |
| 4 | Lights Out | Night, MiGs, searchlights, fighters, decoy | They are moving the moles at night |
| 5 | The Big One | B-52, S-200, and the dacha itself | He gardens. You see? He *gardens* |
| 6 | Everybody, All at Once | A silo that moves around by train | The croquet lawn at HQ has a brown patch |
| 7 | Glow in the Dark | The atomic bomber, the main complex | Nobody asks any more |

**The commander: General Harlan P. Bunting**, who believes the silos exist to ruin the American lawn. That makes the two games a matched pair: one general defends his dacha, the other his lawn.

**How each raid is bombed** (raids 5 to 7 decided 2027-01-01)

| Raid | Style |
|---|---|
| 1 | The round bombsight |
| 2 | Skip: low, and bounce it in at the front door |
| 3 | Toss: pull up and throw it |
| 4 | String: one press, a row of bombs |
| 5 | Parachute: three huge bombs, one a silo, drifting on a wind that the washing lines and chimney smoke show. A ring shows where the wind will put it. Drop upwind, then get clear |
| 6 | Chase: the bomber follows the train by itself, hopping its tunnels. One lid opens at a time, for five seconds; move the ring to that wagon and drop (changed after the owner's first play: flying, throttle and lids at once made no sense) |
| 7 | Hot run: one very fast pass over the complex. Fast outruns the guns but heats the bombs, so the ring swells and shakes; ease off to steady it, then drop |

**The atomic bomber's heat:** warnings first. Too hot for too long and a bomb cooks off and falls out by itself, leaving one fewer for the silos. Clouds and lakes cool it quickly, slowing down gradually. Milestone 5 reuses the rule.

**Finale:** the last bomb jams, and somebody must climb down and kick it. You ride it into the last silo, steering, hat in hand, for about 25 seconds: past flak, balloons, geese and washing lines. You always reach the silo; steering well changes the medal and some jokes, never the ending. This happens only once in the game.

**The reveal**, in every ending: the final missile bursts over the whole valley and it really is full of dandelion seeds. Bunting was right. It is the worst possible outcome. Four endings follow from how many of the 21 silos you hit and how many aircraft came home:

| | Many home | Few home |
|---|---|---|
| **Many silos** | A parade, on a lawn that is already sprouting | Bunting wins, but the crews stay on with Pomidorov, who feeds them better |
| **Few silos** | Everyone is safe, and every lawn in America goes yellow | Bunting is posted to the dacha as under-gardener |

**Other voices:** a nervous navigator, a bombardier in love with the sight, a tail gunner who reports everything late, and Pomidorov, who keeps breaking in on the radio to complain about the noise.

## Bonus level: Project Pluto

Finishing the campaign, with any ending, unlocks it on the title screen. You fly an unmanned missile with a bare nuclear reactor for an engine around Pomidorov's capital, at rooftop height and about three times the speed of sound. It takes about 5 minutes and never touches the saved war.

**None of it happened.** It is General Bunting's film asking Congress for the money, so the rule that nobody dies still holds. The city is a model on a table. Bunting narrates over scratched stock, with a rosy view of fallout. At the end the lights come up and the senators react.

**Hitting a building** (agreed for the flying test): it comes down and you go straight through, knocked off line, slower, and with a jump in reactor heat, all by the building's size. It has to hurt: in the first play it had no effect at all. Your own blast does the same. Nothing ends the flight; a reactor too hot for too long throws a warhead by itself.

**The city** is invented: onion domes, wedding-cake towers, tower blocks, a river with bridges, and a very large statue of a tomato. Low now means down the boulevards and under the bridges, with buildings where the trees used to be. Fly too far out (agreed 2027-01-01) and you see the edge of the table and the studio beyond it, and the missile turns itself back.

**The missile is the star, and it must look diabolical.** It gets the most modelling effort of anything in the game: extra detailed, and menacing from every angle. Everything else here is a joke; the missile itself is played completely straight. The shape follows the owner's five reference pictures (2027-01-01); they are other people's work, so they stay out of this repository. The details below were agreed the same day:
- *Shape*: a very long needle, as big as a locomotive, thickening slowly towards the tail. Small, sharp control fins near the nose, large swept fins at the tail. No cockpit and no face: nobody is in there.
- *The intake* is the signature: a fat engine pod slung under the rear belly, with a sharp metal spike in the middle of its round, red-lipped mouth. The pod blends into the body and ends in one wide exhaust with a scorched red rim.
- *Skin*: a blue-black nose cone covering the front third, meeting bare polished metal at a hard line. The metal shows its ring-shaped panels and catches the light of sky and fire. Plain USAF lettering and a star, as if this were all perfectly normal.
- *Detail*: about 12,000 triangles, twice a lead bomber, and its own 256 textures: riveted plates, heat-blued metal round the exhaust, warning stencils, streaks of soot, a row of numbered warhead hatches along its back.
- *Launch*: the level opens on it climbing out of a wall of orange smoke at night, lit from below, with flared rocket boosters clustered round its tail. They burn out and tumble away one by one, then the reactor lights.
- *Alive*: fins that twitch, hatches that snap open and eject, a reactor glowing through the seams and exhaust that brightens with heat, air shimmering behind it, and roofs and windows giving way as it passes.
- *From behind* is how you see it nearly all the time, so the tail, back and exhaust get the most care. The launch and the final dive show off the nose and the intake.
- *Sound to match*: a continuous tearing roar with something wrong underneath it.

**Flying** is free, unlike the raids: always forward, but every turn is yours. There is no route, wing, gadget or war room.

**Warheads: lob and outrun**
- You carry twelve at a time. Space releases one. Painting fresh ground makes new ones, faster the lower you fly (added after the first play of free flight, 2027-01-01: twelve ran out in a minute).
- It pops upward and bursts five seconds later, flattening everything for half a mile, about a fourteenth of the city (made over ten times bigger after the second play, 2027-01-01). Fly straight away and you only feel the wind, which pushes you along; circle and it catches you.
- The blast also clears defences, and its cloud hides you from radar for a while (agreed 2027-01-01).

**The trail: paint the city**
- Ground you pass low over glows, and stays glowing. The lower you fly, the brighter and wider the stripe.
- Defences under it go quiet: the crews find a reason to be elsewhere.
- Crossing your own trail heats the reactor, as speed heats the atomic bomber in raid 7. So the city slowly fills with places you would rather not go, and a good run is a planned set of loops.
- Flying low along the river cools you (agreed 2027-01-01).

**Defences** are everything from the campaign at once, in rings that thicken towards the centre. At this speed a missile behind you can't catch up; the danger is ahead. The 3-second warning still applies, so each is announced from further out.

Built 2027-01-01 (numbers in `sim/pluto-defences.js`), played by the owner ("fun"):

- 77 guns, 14 S-75 sites and 37 searchlights on the roofs, and two S-200s outside the town. Bring the house down, or paint the street, and the crew is gone.
- Radar sees you above about 200 feet, less when fast. Low, or in a warhead's cloud, missiles lose you.
- A missile gives at least 3 seconds (S-200: 5). The screen says TURN when turning works. Straight on is always a hit; a hard turn held is not.
- MiGs come head on in pairs from 40 seconds in.
- A hit costs speed, aim and reactor heat, like a building. It never ends the flight.

**Damage** never ends the showing (decided 2027-01-01): a hit costs speed, aim and heat. The film snapping, and ending early at the third snap, was offered twice and left out.

**The finish** (built 2027-01-01; the owner asked for a way to end it). When 85% of the city is down, only the palace matters: it stands up to every warhead, and the missile itself is the last one. Fly into it. Everything goes, and the camera draws back until you see the table, its legs and the studio lamps going out. White screen, film flapping on the reel, lights up.

**The score** is the share of the city painted, the targets flattened and the final dive, given as the sum Congress votes you (agreed 2027-01-01). Senators Crumb, Fitch, Ransom and Pym react one by one to what you did, then vote. The best sum is kept on the title screen, apart from the saved war. Under $200 million is a small sum; $420 million is everything.

**The film** (built 2027-01-01, approved 2027-01-02): a countdown and title cards, the launch, the flight with Bunting talking over it, the table, the committee. The opening can be skipped and is shown once per visit. The worn film look can be switched off on the pause card.

## Attrition without corpses

- You start with 10 wing aircraft, and only a few replacements arrive. **A lost aircraft is gone for good.**
- **Crews always parachute.** They spend the next raid as Pomidorov's house guests, send a postcard, and return on the raid after that, rather heavier.
- If your own bomber goes down, you bail out and the raid ends. Hit at least one silo and the campaign moves on; hit none and you fly it again, with your losses kept.
- **No death spiral:** if the hangar can't fill three slots, HQ sends something humiliating, such as a crop duster. It works, slightly.
- Progress saves in the browser after each raid.

## Look

Reference: the gun camera stills in `F:\sage\explorations\intercept-3d\stills`, the look the owner picked for SAGE v9.

| | Dacha today | Mind the Trees |
|---|---|---|
| Lines of picture | about 296 | 720 (1280×720 at 16:9) |
| Aircraft | 1,200 to 2,600 triangles | Lead 5,000 to 7,000; wing about 3,000; the Pluto missile about 12,000 |
| Shades per colour channel | about 13 | 32 |
| Dither | Obvious everywhere | Seen in sky, haze, smoke and shadow; hardly at all on aircraft |
| Textures | 64×64, brightness only | 128 to 256, full colour: panel lines, rivets, nose art, stains |
| Trees | A few dozen | Thousands |

- Keep hard pixels, per-vertex lighting and thick haze. No bloom, no smooth shadows, no normal maps.
- **The aircraft's shadow on the ground is essential**: it is how you judge height.
- Things that move make the difference: flexing wings, propellers, bomb doors, pilots' heads, foliage stuck where you hit it.
- Each raid gets its own light: dawn, noon, storm, moon, and a final sunset the wrong colour.

## Sound

Everything is still synthesised. In Dacha, every sound feeds one output with volumes set by hand, so a loud one pushes the rest down. That is what to fix.

**An even mix**
- Six separate channels: engines, weapons, explosions, voices, music, interface.
- Every sound is rendered offline, measured, and set to a loudness target for its type. A test fails if one is more than 2 dB out.
- Voices dip music and engines slightly. Nothing else ducks anything.
- A cap on simultaneous sounds: the least important drops out first.
- The final limiter is a safety net. If it works hard in a busy scene, the mix is wrong.

**More variety**
- Explosions by type: flak, missile airburst, ground hit, silo, distant. At least four versions of each, never the same twice running.
- Four engine characters that respond to throttle, damage and which side you hear them from.
- The world: wind by speed, treetops whipping past, radar tones that tighten as a lock forms, birds, cows, a village band.
- **Known dislikes from Dacha:** no falling sine tone in explosions (tom-toms), no static from crushed or clipped audio.

**Voices:** each character has their own pitch, rhythm and radio filter. Captions carry the joke.

**Music:** an original march, plus "When Johnny Comes Marching Home". Snare only at the border, brass near the target, a limping waltz on lost engines, balalaika whenever Pomidorov calls.

## Controls

| Action | Control |
|---|---|
| Steer | Mouse |
| Throttle | W / S |
| Wing orders | 1 / 2 / 3 |
| Chaff; release in the sight | Space or click |
| Look back | Q (hold) |
| Gadget | E |
| Sound, pause | M, Esc |

Invert-Y is an option. The game must be playable using captions alone, with sound off.

## How it is built

- Plain JavaScript modules with no build step and no libraries, hosted on GitHub Pages like the others. It needs a small local server to run, as SAGE does.
- **Graphics move from Dacha's software renderer to the GPU (WebGL2).** Thousands of trees and bigger models won't fit in the old one. The scene is drawn at 1280×720, then a final pass reduces colours and dithers, so it still looks like 1993.
- Models and textures are still built in code. Dacha's modelling helpers and several of its models (jammer, launchers, dacha, cow) are the starting point, copied in rather than shared.
- **The game rules run without graphics or sound**, so scripted players can fly the campaign in Node for balancing.

```
index.html
src/main.js            loop, screens, saving
src/sim/               rules only: flight, defences, wing, bombs, campaign
src/world/             terrain, tree placement, raid definitions
src/gfx/               WebGL renderer, dither pass, mesh tools, textures, effects
src/gfx/models/        one file per family
src/audio/             mixer, synth, voices, music
src/ui/                war room, bombsight, captions, debrief
src/text/              briefings, chatter, postcards
tools/                 balance players, loudness check, screenshots
```

## Milestones

Each ends with something you play and judge before the next begins.

1. **Does flying low feel good?** One valley, the B-50, trees, haze, shadow, engine and wind. Includes sliders for dither and resolution so you can choose the look. *This is the biggest risk, so it goes first. If it isn't fun with no enemies at all, we fix that before anything else.*
2. **One whole raid.** Raid 2 from briefing to debrief: war room, S-75s, flak, jammer, the sight. The mixer and the loudness check arrive here.
3. **The campaign.** Raids 1 to 4, the B-47, all wing roles, attrition, postcards, saving.
4. **The big half.** Raids 5 to 7, the B-52, the atomic bomber, the S-200, the train, the finale and endings.
5. **Project Pluto.** The bonus level, in two steps, each played and judged:
   - *Does it feel good?* The missile model, finished rather than a stand-in and judged on its own from all sides first; then free flight, a plain block city, the lobbed warheads and the trail, with nobody shooting. Free flight and thousands of buildings are both new, so they are the risk.
   - *The film.* The finished city, defences, film look, Bunting's narration, the final dive, the senators and the score.
6. **Polish.** Balance, final mix, jokes, landing page.

## Checking it

- **Balance:** a steady scripted player should finish the campaign nearly every time with about half the wing left. A clumsy one should lose some raids from raid 4 on, yet still reach an ending.
- **Fairness:** no hit without at least 3 seconds' warning; every raid winnable by at least two clearly different routes.
- **Bonus level:** a steady scripted player reaches the final dive nearly every time. Everyone can finish; the clumsy are voted less. No spot where a turn can't save you from your own blast.
- **Speed:** 60 frames a second at 1080p on the owner's own computer (weaker machines don't matter), with the busiest scene measured, including several mushroom clouds over the painted city.
- **Sound:** the loudness check passes, and you listen to a busy minute at each milestone. A script can't hear tom-toms.
- **Look:** screenshots of every model and raid, reviewed each milestone.

## Not in this version

Phone and touch, gamepad, a Soviet campaign, a free-roaming map for the raids (the bonus level has one), multiplayer, recorded voices.
