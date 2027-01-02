// What the crew, the wing and one neighbour have to say.

export const SPEAKERS = {
  navigator: 'Navigator', gunner: 'Tail gunner', pomidorov: 'Pomidorov', bombardier: 'Bombardier',
  jammer: 'Gramophone', hunter: 'Radar hunter', decoy: 'Decoy', bunting: 'General Bunting',
  fighter: 'Fighters', duster: 'Crop duster', pilot: 'You',
};

// Said in order, more tightly each time. Each must sound new after the last.
export const MIND = [
  'Mind the trees, please.',
  'Mind. The. Trees.',
  'The trees. Mind them. I am asking nicely.',
  'I have written to my mother about these trees.',
  '... mind the trees.',
];

export const LINES = {
  takeoff: ['Border ahead, skipper. Stay low. And mind the trees.'],
  takeoff1: ['A milk run, they said. No poles today. Stay under the radar and mind the trees.'],
  takeoff3: ['New aeroplane, skipper. Very fast. The trees will be arriving sooner.'],
  takeoff4: ['It is dark, skipper. The trees are still there. I have checked.'],
  takeoff5: ['She is a big girl, skipper. We will not fit between the trees. Over, please. Over.'],
  takeoff6: ['Everybody is out today, skipper. Us, them, and somewhere a train. Mind the trees.'],
  takeoff7: ['Reactor lit. The trees are already leaning away from us.'],
  engine: ['That was an engine.', 'We seem to have fewer engines than before.', 'Number gone. I will update the paperwork.'],
  ground: ['That was the ground, skipper.', 'The hill was there first.'],
  building: ['That was somebody\'s house.', 'We have rearranged a roof.'],
  snag: ['We have collected a pine. Waggle the wings!'],
  shaken: ['It has let go.', 'Pine away. Somebody will miss that.'],
  foliage: ['We are wearing rather a lot of shrubbery.', 'The wings are now mostly salad.'],
  high: ['Rather high, skipper. Every radar in the country can see us.', 'We are very visible up here.'],
  low: ['I could pick flowers from here.', 'I can see what the cows are reading.'],
  fast: ['We are quick, skipper, and quick shows. Lower, or ease off.', 'At this speed their screens see further down. Lower!'],
  hay: ['Straw. Everywhere. Straw.'],
  offroute: ['The route is back that way, skipper.'],
  bail: ['Everybody out. And mind the trees.'],
  finish: ['That is the frontier. We are still mostly an aeroplane.'],

  painted: ['Something just looked at us. Get down, or get behind something.'],
  alert: ['That is their radar. They know. They ALL know.'],
  lock: ['Missile radar. It is thinking about us. Lower, please.', 'It is looking at us again.'],
  launch: [
    'TELEGRAPH POLE! Get low, or wait and turn hard!', 'Another pole! Coming up!', 'Missile! Missile! Also, missile!',
    'He has thrown another one.', 'Pole. I am no longer counting.',
  ],
  another: [
    'And another behind it! Turn for each one!', 'They come in packets, skipper.', 'There is a second helping.',
    'More behind that one. Do not relax.', 'He has sent its brother.', 'They are queueing.',
  ],
  lostLow: ['It cannot find us down here. Bless these hedges.', 'Lost us in the vegetables.'],
  lostHill: ['It has lost us behind the hill. Good hill.', 'The hill has taken it.'],
  lostChaff: ['It has gone after the tinsel!', 'Tinsel. It fell for the tinsel.'],
  lostOff: ['He has switched off, and the pole has gone for a walk.', 'No radar, no aim. It is just wandering.'],
  airburst: ['That one was close. My tea is on the ceiling.', 'Very loud. Very near. No complaints otherwise.'],
  flakwarn: ['Guns ahead. Do not fly straight!', 'More guns. Wriggle, skipper.', 'Flak. You know what to do. Wobble.'],
  flakhit: ['They have hit us with a small and rude shell.'],
  missilehit: ['The pole got us. I want that noted.'],
  silenced: ['His radar has gone quiet.', 'One less thing looking at us.'],
  nothing: ['Nothing near enough to dive on, skipper.'],
  // Who it was, so nobody has to wonder.
  lostjammer: ['The gramophone is shot down. Parachutes, all parachutes.', 'We have lost the other gramophone.'],
  losthunter: ['Radar hunter is shot down. They are waving.', 'We have lost another radar hunter.'],
  lostdecoy: ['Decoy is shot down. Parachutes, and one inflatable.', 'We have lost another decoy.'],
  lostfighter: ['The fighters are shot down! Parachutes, both of them.', 'There go the other fighters.'],
  lostduster: ['The crop duster is shot down. He is not upset.', 'We have lost another duster.'],
  pop: ['It has shot the balloon! The poor balloon.', 'Rubber everywhere.'],
  out: ['Now everyone is awake. Home, skipper. Briskly.'],
  nochaff: ['That was the last of the tinsel.'],

  shortpole: [
    'SHORT POLE! Those see into the hedges. Get a hill between us!',
    'A little one, and very keen. Behind something solid!',
    'Another small pole. Small does not mean friendly.',
  ],
  longpole: [
    'LONG POLE! A very large one. Right down in the jam, or wait and turn!',
    'That is the big pole again. It has come a long way to see us.',
    'Long pole! It is the size of a church!',
  ],
  warm: ['Reactor is warm, skipper. Ease off, or find us a cloud.', 'Warm again. I have taken off my second jumper.'],
  hot: ['It is HOT in here. Cloud, lake, or slower. Please.', 'Hot. The paint is asking questions.'],
  ideas: ['The bombs are having ideas! Cool them down NOW!', 'One of them is humming. They must not hum!'],
  cookoff: ['One has gone. By itself. It did not even say goodbye.', 'And another has let itself out.'],
  coolcloud: ['Ah. Cloud. Lovely wet cloud.', 'More cloud. I could kiss it.'],
  coollake: ['Lake. Look, we are making steam.', 'Another nice cold lake. The fish are furious.'],
  train: ['There is a train, skipper. It has seen us. It is going FASTER.'],
  tunnel: ['Tunnel! That is a hill, skipper! Up!', 'Another tunnel! Over the top!', 'Hill! The train goes through. We do not!', 'Up! Up! More hill!'],
  ownbomb: ['That was our own bomb. We were asked to leave.', 'We were too near. Again. It was OUR bomb.'],
  jam: ['The last one will not leave, skipper. It likes it here.'],
  climb: ['Somebody has to go down and kick it. Everybody is looking at you.'],
  ride: ['It is away! Skipper? ... Skipper, you are ON it!'],
  wave: ['We can see your hat from here. Mind the geese, please.'],
  seeds: ['Skipper... there was no bomb in it. It is fluff. It is all fluff.'],
  lit: ['Searchlight! We are on the stage. Get out of it!', 'He has us in the lamp. Wriggle.', 'Lit up like a shop window.'],
  dark: ['Dark again. Lovely dark.', 'He has lost us. Nobody sneeze.'],
  mist: ['Into the mist. Nobody can see us. Including me.'],
  mig: [
    'Fighter behind! When he shoots, turn hard!', 'MiG! Mist, cabbages or a hard turn, skipper.',
    'Another one. He looks keen.', 'Company, astern. Uninvited.',
  ],
  migfriend: ['MiG going for one of ours! Call the escort.', 'He has picked on one of the others.'],
  migagain: [
    'He is coming round again! He has taken it personally.', 'Same one, skipper, back for the rest. Turn when he shoots!',
    'He has remembered where we live.', 'Round he comes. Somebody should tell him no.',
  ],
  migmiss: ['Missed! Missed us by a garden.', 'He has gone by, looking puzzled.'],
  miglow: ['He will not come down here among the cabbages.'],
  migcloud: ['Lost him in the soup.'],
  migchased: ['Our boys are showing him the way out.', 'The escort has him. Good escort.'],
  mighit: ['He has put holes in us. Rude holes.'],
};

// The navigator calling what is coming, about twenty seconds out. {where} is
// which side it is on; {things} is a list, when there is more than one.
export const CALLS = {
  flak: [
    'Guns {where}, skipper.', 'More gunners {where}.', 'Another gun party {where}.', 'Guns {where}. They look keen.',
    'Gunners {where}, finishing their tea.', 'Yet more guns {where}.', 'Guns {where}. I am making a list.', 'And guns {where}.',
  ],
  s75: [
    'Telegraph pole {where}.', 'A pole {where}. Think low.', 'Another pole {where}.', 'Pole {where}. A tall one.',
    'More carpentry {where}.', 'A pole {where}, waiting for us.',
  ],
  s125: [
    'Short pole {where}. Find a hill.', 'Little pole {where}.', 'Another small pole {where}.', 'A stumpy one {where}.',
    'Short pole {where}. It knows our face.',
  ],
  s200: [
    'Long pole {where}. Keep right down.', 'A very big pole {where}.', 'Another long one {where}.', 'The big carpentry is {where}.',
    'Long pole {where}. It can see my mother from there.',
  ],
  light: [
    'Searchlight {where}.', 'A big torch {where}.', 'Another lamp {where}.', 'Searchlight {where}. Do not pose.',
    'One more torch {where}.', 'A lamp {where}, looking about.', 'Torch {where}. Act natural.',
  ],
  unknown: [
    'Something {where}. No idea what.', 'Something else {where}. Not on my map.', 'A mystery {where}.',
    'Something {where}. Possibly a shed.', 'Another something {where}.',
  ],
  several: [
    'Busy {where}: {things}.', '{things} {where}, all at once.', 'A crowd {where}: {things}.', 'We have {things} {where}.',
    'Reception committee {where}: {things}.', 'Count them {where}: {things}.', 'Now {things} {where}.', 'Also {where}: {things}.',
  ],
};
export const WHERE = { left: 'on the left', right: 'on the right', ahead: 'dead ahead', both: 'on both sides' };
// One of a thing, and several.
export const THINGS = {
  flak: ['guns', 'lots of guns'], s75: ['a pole', 'poles'], s125: ['a short pole', 'short poles'], s200: ['a long pole', 'long poles'],
  light: ['a searchlight', 'searchlights'], unknown: ['something odd', 'odd things'],
};

// Every way of saying this call, the freshest wording first.
export function callLines(kinds, side, turn = 0) {
  const count = new Map();
  for (const k of kinds) count.set(k, (count.get(k) || 0) + 1);
  const things = [...count].map(([k, n]) => THINGS[k][n > 1 ? 1 : 0]).join(' and ');
  const list = CALLS[kinds.length > 1 ? 'several' : kinds[0]];
  return list.map((_, i) => {
    const line = list[(turn + i) % list.length].replace('{where}', WHERE[side]).replace('{things}', things);
    return line[0].toUpperCase() + line.slice(1);
  });
}

export const WING = {
  jammer: ['Gramophone on. Side one.', 'Gramophone again. Side two.', 'They have asked us to stop. We shall not.'],
  hunter: ['Radar hunter, going to have a word with them.', 'Hunting. Back in a moment.', 'Radar hunter. I can smell their wiring.'],
  decoy: ['Decoy. Inflating the gentleman now.', 'Gentleman inflated. Do not laugh at him.', 'He is out again. Patched.'],
  fighter: ['Fighters here. Where is the party?', 'Escort up. We will take the gentleman off your tail.', 'Tally ho, or whatever it is.'],
  duster: ['Crop duster. I do not know why I am here either.', 'Spraying. It is mostly water.', 'Please hurry. I have a field at four.'],
  ready: ['Ready again, skipper.', 'Rewound. Say the word.'],
  standby: ['Standing by. Waiting for the moment.', 'Not yet, skipper. Holding.', 'We shall wait for it.'],
};

export const SIGHT = {
  start: ['Hush now. There they are. Look at them.', 'Gently. She has to feel it is her own idea.'],
  silo: ['And the next beauty.', 'Another. I could weep.'],
  release: ['Off you go, darling.', 'There. Fly.', 'Goodbye, little one.'],
  hit: ['Like a champagne cork. Oh, lovely.', 'Straight down the middle. I am a happy man.', 'Perfect. Frame it.'],
  bong: ['Bong. The lid was shut. She is very hurt.', 'Bong. We knocked. Nobody answered.'],
  miss: ['A very handsome hole. Beside the silo.', 'We have dug them a pond.'],
  passed: ['It has gone by. You did not even say goodbye.'],
  flare: ['I have lit a flare. Look how she glows.'],
  // The runs that are flown.
  skip: ['Down on the grass. We knock at the front door.', 'The door is open. Low, like a gentleman.'],
  toss: ['When I say, pull. Then we throw her.', 'We shall throw her. Do not tell her mother.'],
  string: ['A flare, and all three in a row. One button.', 'Three in a line. Press once, then hold her straight.'],
  pull: ['Pull! Pull now!', 'Now! Haul her up!', 'Up, up, up! Pull!'],
  lob: ['Up she goes. Now we leave.', 'Thrown. Do not look back. I will look back.', 'Fly, fly. She will find her own way.'],
  high: ['Bong. Off the roof. We were too high.', 'Bong. Over the door. Lower, next time.', 'Bong. She has hit his chimney.'],
  chute: ['One each. They are very big. She goes where the washing goes.', 'Look at his sheets. Drop her upwind, and then we leave.'],
  chase: ['They have taken them on HOLIDAY. After that train!', 'Down the line, gently. We wait for a lid, and then we wave.'],
  hot: ['One pass. Very quick. Do not breathe on them.', 'Fast, and her hands shake. Slow, and we are shot at. Choose, darling.'],
  drift: ['There. Look at her sail. Now LEAVE, please.', 'She is out. Turn away. Turn away!', 'Down she drifts. Go, go, go!'],
  clear: ['Good. Further. Further than that.', 'We are leaving. She understands.', 'Do not look. I am looking.'],
  blast: ['Oh. Oh, that is much bigger than on the label.', 'My eyebrows! Look at it. LOOK at it.', 'They will have felt that at home.'],
  wagon: ['A wagon! On the move! Oh, I am weeping.', 'And the next. Punctual to the last.', 'All change, please.'],
  clang: ['Clang. The lid was shut.', 'Clang. She has bounced off a train.', 'Clang. Wait for the lid, please.'],
  clean: ['All three. In a row. Like corks at a wedding.'],
};

export const LATE = {
  brush: ['Tail gunner here. I think we touched a tree.', 'Tail gunner. Leaves going past, sir. Lots.'],
  hit: ['Tail gunner. We hit something a while back.', 'Tail gunner. Is that smoke ours?'],
  cows: ['Tail gunner. Cows. Several. Annoyed.'],
  birds: ['Tail gunner. Some birds are shaking their fists.'],
  near: ['Tail gunner. Big tree just gone past, sir. Very close.'],
  missile: ['Tail gunner. I believe there was a missile.'],
  flak: ['Tail gunner. Little black clouds behind us, sir. Charming.'],
  silo: ['Tail gunner. Something large has gone up back there. In its underwear.'],
  mig: ['Tail gunner. He has gone, sir. I waved.'],
  light: ['Tail gunner. Somebody is waving a very big torch.'],
  heat: ['Tail gunner. My sandwich has toasted itself, sir.'],
  train: ['Tail gunner. We have just overtaken a train, sir. They waved.'],
};

export const POMIDOROV = [
  'Who is this? Do you know what TIME it is?',
  'My cows will give only yoghurt now!',
  'Some of us are trying to sleep!',
  'You have frightened the church. The WHOLE church!',
  'Go and make this noise over your own vegetables!',
];
export const POMIDOROV_NIGHT = [
  'It is the middle of the NIGHT!',
  'My moles heard that. Now they are moving again.',
  'Turn out that noise, some of us are in bed!',
  'I have put on my dressing gown. You will pay for that.',
];
export const POMIDOROV_STORM = [
  'In THIS weather? My washing is out!',
  'First the thunder, now you!',
  'You will catch your death. I hope.',
  'My barometer warned me about you.',
];
export const POMIDOROV_HOME = [
  'That is my HOUSE. I LIVE there!',
  'I am in the greenhouse! There is a lot of GLASS in a greenhouse!',
  'Forty rows of beans, and you come now!',
  'You are blowing on my seedlings!',
];
export const POMIDOROV_TRAIN = [
  'You are making the train late! It has NEVER been late!',
  'All of you? All at ONCE? I have only six chairs!',
  'The beet harvest will be all over the line!',
  'My cousin is on that train!',
];
export const POMIDOROV_GLOW = [
  'Why is it GREEN? Why are you green?',
  'My cucumbers are leaning toward you!',
  'I can read my newspaper by you. At NIGHT!',
  'The hens have all laid at once!',
];
// The last few minutes of the war.
export const FINALE = {
  kick: ['Nobody is to tell my wife about this.'],
  cork: ['Wait. Wait! That one is not READY!'],
  truth: ['... Dandelions. They ARE dandelions. I was RIGHT. I was right!'],
  sorry: ['Of course they are dandelions! What did you think they were?'],
  sneeze: ['Ah... aah... AAAH-CHOO!'],
  lone: ['Geese! Sorry! Sorry, madam!', 'Excuse me! Coming through!', 'Is that somebody\'s SHIRT?', 'Left a bit! Your OTHER left!'],
};
export const POMIDOROV_WALTZ = ['Who is playing that waltz? Turn it OFF!', 'Eleven days of that waltz I suffered. ELEVEN!'];
export const POMIDOROV_SILO = ['My silo! That was my second-best silo!', 'You have popped it! Do you know what they COST?'];
