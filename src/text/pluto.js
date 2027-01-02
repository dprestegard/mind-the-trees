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
  quiet: 'That crew saw the glow and left',
  migdown: 'One MiG fewer. He got out fine',
  friendly: 'Their missile, their flats',
  last: 'That will do. Now the palace: you are the last warhead',
};

// What the height plate says about radar.
export const RADAR = { seen: (feet) => `Radar sees you over ${feet} ft`, low: 'Under the radar', cloud: 'Hidden by the cloud' };

export const END = {
  title: 'The lights come up',
  // From the worst flying to the best: the first whose test passes is used.
  lines: [
    [(s) => s.burns >= 6, 'The city was a model, the palace was plywood, and the missile was caught in its own explosion more often than the script asked for.'],
    [(s) => s.smashed >= 60, 'The city was a model. The carpenter would like it known that the explosions were for knocking it down, not the missile.'],
    [(s) => s.painted >= 0.3, 'The city was a model and the glow was paint. It will not come off the table, the carpet or the senators.'],
    [() => true, 'The city was a model, the palace was plywood, and nobody was hurt except one studio lamp.'],
  ],
  rows: { time: 'Running time', thrown: 'Warheads thrown', painted: 'City painted', smashed: 'Flown through', hits: 'Hit by the defences', sent: 'Crews who went home early', burns: 'Caught by your own blast' },
};
