// How the war ends. He was right, in every ending: that is the worst of it. Which
// one you get follows from how many silos went pop and how many aircraft came home
// (see `ending` in sim/campaign.js). Each is a few pictures drawn by ui/ending.js.

export const ENDINGS = {
  // Many silos, many home.
  parade: {
    title: 'The Parade',
    cards: [
      { picture: 'valley', who: 'navigator', line: 'It is dandelions, sir. All the way down. It was only ever dandelions.' },
      { picture: 'parade', who: 'bunting', line: 'I SAID it was dandelions. Seven years I have said it. Strike up the band.' },
      { picture: 'sprout', who: 'bunting', line: 'What is that by my shoe? No. No, it is an ordinary yellow thing. Keep marching.' },
      { picture: 'sprout2', who: 'pomidorov', line: 'They like to be walked on. I should have told you. Congratulations!' },
    ],
    last: 'General Bunting was right about everything, and has never been so unhappy.',
  },
  // Many silos, few home.
  guests: {
    title: 'The Guests',
    cards: [
      { picture: 'valley', who: 'navigator', line: 'Seeds, sir. Nothing but seeds. You were quite right, sir. Sir?' },
      { picture: 'desk', who: 'bunting', line: 'Victory! Bring home the crews! What do you mean, they have sent their apologies?' },
      { picture: 'table', who: 'pomidorov', line: 'They may go whenever they like. There is also cake.' },
      { picture: 'table2', who: 'gunner', line: 'Tail gunner here. Staying till the plums are in, sir. And then the other plums.' },
    ],
    last: 'The war is won. Nobody can find anybody to tell.',
  },
  // Few silos, many home.
  yellow: {
    title: 'The Yellow Summer',
    cards: [
      { picture: 'valley', who: 'navigator', line: 'They are seeds, sir. And there are rather a lot of silos we did not hit.' },
      { picture: 'launches', who: 'pomidorov', line: 'I was only ever going to send ONE. As a present! Now they have all gone off.' },
      { picture: 'street', who: 'bunting', line: 'Maine. Ohio. All of Nebraska. Yellow! And the people are out there PICKING them.' },
      { picture: 'street2', who: 'bunting', line: 'My wife has put some in a vase. She says it cheers up the room.' },
    ],
    last: 'Everyone is home and safe, and every lawn in America has gone yellow. It looks very nice.',
  },
  // Few silos, few home.
  gardener: {
    title: 'The Under-Gardener',
    cards: [
      { picture: 'valley', who: 'navigator', line: 'Dandelions, sir. You were right. They would like you to go and say so in person.' },
      { picture: 'posting', who: 'bunting', line: 'A posting. Abroad. "To assist with the beds." There is some mistake about the word beds.' },
      { picture: 'garden', who: 'pomidorov', line: 'Not like that. Gently. Talk to it. Tell it about your day.' },
      { picture: 'garden2', who: 'bunting', line: 'It came up. Harlan, I said, it came up. Nobody is to mow near it. NOBODY.' },
    ],
    last: 'Under-Gardener Bunting reports that all is quiet, and that the third row wants thinning.',
  },
};
