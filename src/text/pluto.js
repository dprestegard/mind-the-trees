// What is said in and after the flight over the capital.

export const SAY = {
  look: 'Hold Q to watch it',
  empty: 'Racks empty. Paint fresh ground to make more',
  edge: 'That is the edge of the table. It turns itself round',
  caught: 'Caught by your own blast',
  column: 'Out of the cloud!',
  warm: 'Reactor warm',
  hot: 'Reactor hot: slow down, climb or find the river',
  ideas: 'A warhead is about to leave by itself',
  cookoff: 'It left by itself',
  cooling: 'The river takes the heat',
  stands: 'The palace is still standing',
  seen: 'Radar has you. Get down low',
  launch: 'Missile! Turn when it says so',
  big: 'S-200: the enormous one',
  turn: 'TURN',
  migs: 'MiGs, head on. Dodge them',
  last: 'That will do. Now the palace: you are the last warhead',
};

// What the height plate says about radar.
export const RADAR = { seen: (feet) => `Radar sees you over ${feet} ft`, low: 'Under the radar', cloud: 'Hidden by the cloud' };

// The cards at the head of the film.
export const TITLES = [
  ['GENERAL H. BUNTING', 'presents'],
  ['PROJECT PLUTO', 'a film about money'],
];

// What General Bunting says over the film. Every line is said once at most, in
// order. Higher ranks are said first; rank 9 interrupts. See pluto/narrator.js.
export const NARRATION = {
  opening: { rank: 9, lines: ['Senators. This is Pluto. It is sixty feet long, and nobody is in it.'] },
  boosters: { rank: 9, lines: ['Those bits are meant to fall off.'] },
  reactor: { rank: 9, lines: ['And there goes the reactor. We left the lid off. It saves weight.'] },
  arrive: { rank: 9, lines: ['Here is the enemy capital. It is a Sunday, and everyone is at the seaside.'] },
  thrown: { rank: 4, lines: [
    'It carries twelve of these. Twelve is a saving. They come in twelves.',
    'Up it goes, and here is the clever part: we leave.',
    'Another one. They are cheaper if you use them.',
    'That one is for the taxpayer.',
  ] },
  burst: { rank: 4, lines: [
    'Half a mile, flattened. You may now see the river from the river.',
    'Observe the cloud. Our artist had a very happy afternoon with that cloud.',
    'The blast wave has opened every window in the district.',
    'And a fine new car park.',
    'There is nothing there now that could possibly go wrong.',
  ] },
  made: { rank: 2, lines: [
    'It makes its own warheads as it goes. Do not ask how. I did, and there was a slide.',
    'A fresh one, still warm. No other missile can offer you that.',
  ] },
  smash: { rank: 3, lines: [
    'Straight through a building. That was in the brochure.',
    'A second building. The missile has not noticed. Nor should we.',
    'That wall was in the way of progress.',
    'We did look into steering. Steering was extra.',
    'I am told that one was listed. It is now on a different list.',
  ] },
  under: { rank: 5, lines: [
    'UNDER the bridge! Nobody asked it to do that. Nobody asked, and it did it.',
    'Under another one. I believe it is enjoying itself.',
    'And again. Gentlemen, and Senator Fitch, that is value.',
  ] },
  tomato: { rank: 8, lines: ['The tomato! They have spent more on that tomato than you have on me.'] },
  palace: { rank: 6, lines: ['The palace is well built, I give them that. We will come back to the palace.'] },
  launch: { rank: 3, lines: [
    'They are shooting at it. I call that jealousy.',
    'Another telegraph pole. They must have a whole field of them.',
    'It does not mind missiles. It is one.',
  ] },
  big: { rank: 5, lines: ['That is the big one, the S-200. Ours is bigger. Ours will be bigger.'] },
  hit: { rank: 6, lines: [
    'A scratch. It will polish out.',
    'That was hit on purpose, to show you that it can be.',
    'The missile is fine. I am fine. We carry on.',
  ] },
  flak: { rank: 3, lines: [
    'Guns on the roofs. On the ROOFS. People have to sleep under that.',
    'Somebody down there is going to have to pay for all those shells. Not us. That is strategy.',
  ] },
  friendly: { rank: 6, lines: ['That was their own missile, into their own flats. You see what we are up against.'] },
  migs: { rank: 5, lines: [
    'Two aeroplanes, coming to have a look. Who would not?',
    'More aeroplanes. They will want to be somewhere else.',
  ] },
  migdown: { rank: 4, lines: ['The pilot stepped out in good time. We sent him a hamper.'] },
  quiet: { rank: 4, lines: [
    'You will notice that the gunners have gone home. That is the glow. It is a very persuasive glow.',
    'Another crew has found a reason to be elsewhere.',
  ] },
  hot: { rank: 5, lines: [
    'It is running a little warm. So would you be.',
    'Warm again. My scientists call that a feature. They called it something else first.',
  ] },
  cookoff: { rank: 7, lines: [
    'It has let one go by itself. Initiative! You cannot teach that.',
    'And another, entirely of its own accord. We are very proud.',
  ] },
  cooling: { rank: 4, lines: [
    'It likes a river. The river will be warm enough to bathe in until about the year 4000.',
  ] },
  caught: { rank: 6, lines: [
    'It has been caught by its own explosion. We are working on introducing them properly.',
    'Caught again. In the real one there will be a mirror.',
  ] },
  edge: { rank: 7, lines: [
    'Do not look at the edge. There is no edge. Look at the missile.',
    'That is a cloud. It is a cloud shaped like a pencil.',
  ] },
  scrape: { rank: 3, lines: ['Very low indeed. It is reading the street names.'] },
  quarter: { rank: 5, lines: ['A quarter of the city, and we have hardly opened the tin.'] },
  half: { rank: 5, lines: ['Half the city. I would ask you to picture the other half, and then not to.'] },
  glowing: { rank: 7, lines: [
    'See how it lights the streets. They will save a fortune on lamps. For nine thousand years.',
    'Fallout has had a bad press. It is dust. You have dust at home.',
    'The green is only paint. I mean the green is only safe.',
    'Any cow under it will give milk that you can read by.',
    'Gardeners tell me they cannot get enough of it. One of them told me twice, with each head.',
    'You can wash it off. We have not found out what with.',
    'At this rate the whole town will be visible from Nebraska. Nebraska has asked us to stop.',
  ] },
  last: { rank: 9, lines: ['Only the palace now. It has no warhead left for that. It IS the warhead. Strike up the band!'] },
  dive: { rank: 9, lines: ['THERE. There! Ladies and gentlemen, the end of the... no. No, do not pull back. Harold, do not pull BACK.'] },
  table: { rank: 9, lines: ['That is a table. Yes, Senator. It is a very large table.'] },
  idle: { rank: 1, lines: [
    'No pilot, so no lunch, no pension and no opinions.',
    'It can fly like this for weeks. The difficulty is asking it to stop.',
    'We have not yet found anywhere to test it. Nebraska has written to us twice.',
    'The noise alone would do most of the work. We have had letters about the noise.',
    'You will see there is nobody in the streets. That is how you know it is Sunday.',
    'The reactor is the size of a grand piano, and plays about as well.',
    'My wife asked what it is for. I said, Dorothy, it is for forty million dollars.',
    'All of this could be yours, Senators. Not this. One like it.',
    'The model... the MISSILE is finished in a colour called Evening.',
  ] },
};

// The committee, when the lights come up. The first line whose test passes is
// said. s: the flight's numbers (stats in sim/pluto.js); v: the vote.
export const SENATORS = {
  crumb: 'Senator Crumb', fitch: 'Senator Fitch', ransom: 'Senator Ransom', pym: 'Senator Pym', bunting: 'General Bunting',
};
export const SENATE = {
  talk: [
    { who: 'crumb', lines: [
      [(s) => s.burns >= 6, 'General, it seems to me the city put up less of a fight than your own explosions did.'],
      [(s) => s.hits >= 6, 'General, they hit it. They hit it all the way through. I lost count, and I was counting.'],
      [(s) => s.smashed >= 20, 'General, I have driven with my nephew, and I have never seen so many walls gone through.'],
      [() => true, 'General, I have sat on this committee for thirty-one years. Was that a tomato?'],
    ] },
    { who: 'fitch', lines: [
      [(s) => s.painted >= 0.2, 'I have green paint on my gloves, my hat and my Senator Pym. Is it meant to hum?'],
      [(s) => s.thrown >= 28, 'I counted the warheads. Then I added them up. Then I had a glass of water.'],
      [(s) => s.under >= 1, 'It went under a bridge. Why did it go under a bridge? Who is PAYING for it to go under a bridge?'],
      [() => true, 'It leaves a trail over wherever it flies. To reach them, General, it flies over US.'],
    ] },
    { who: 'bunting', lines: [
      [(s) => s.painted >= 0.2, 'The hum is optional.'],
      [() => true, 'Only the once, Senator.'],
    ] },
    { who: 'ransom', lines: [
      [(s) => s.dive >= 330, 'Did you SEE it go into that palace? I stood up. I have not stood up since the war!'],
      [(s) => s.targets >= s.sites * 0.95, 'Not one gun left! I say buy it. I say buy two, and fly one of them into the other.'],
      [() => true, 'I liked it. I did not follow it, and I liked it. Put me down for some.'],
    ] },
    { who: 'pym', lines: [
      [(s) => s.time >= 240, 'Is it still on?'],
      [(s) => s.migs >= 3, 'I dreamed about aeroplanes. Is it lunch?'],
      [() => true, 'Seconded.'],
    ] },
  ],
  // Said while the sum is added up, by rank: best first.
  verdicts: [
    { who: 'crumb', line: 'Carried. All of it, General, and nobody is to tell me what it was for.', stamp: 'EVERYTHING', after: 'Bunting has ordered a bigger table.' },
    { who: 'crumb', line: 'Carried. You may have your missile. You may not have it near my house.', stamp: 'VOTED', after: 'It buys one missile, and a great many forms about where not to fly it.' },
    { who: 'crumb', line: 'Carried, with a great deal of muttering. You may have half a missile.', stamp: 'VOTED, IN PART', after: 'Bunting has asked for the front half.' },
    { who: 'crumb', line: 'You may have the price of a better film, General.', stamp: 'A SMALL SUM', after: 'It covers the plywood. It does not cover the tomato.' },
  ],
  title: 'The Senate votes',
  rows: { painted: (n) => `City painted, ${n.toFixed(1)}%`, targets: (n, all) => `Targets flattened, ${n} of ${all}`, dive: (n) => `Final dive, ${n.toFixed(1)} times sound` },
  million: (n) => `$${n} million`,
  best: 'The most they have ever voted',
  was: (n) => `The most so far: $${n} million`,
  truth: 'Project Pluto was real. Its engine ran in the Nevada desert in 1964, and worked. It was cancelled that July, partly because nobody could think of a safe place to fly it.',
};
