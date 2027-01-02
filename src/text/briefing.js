// What General Bunting says before each raid, slide by slide. Each briefing is
// more unhinged than the last. (Raids, reasons and the General are as in
// PLAN.md's table; the words are easy to change.) He only explains what is new:
// how to make the attack gets shorter every time, though after the first it is a
// different attack each time. `hold` is how long a slide stays up, when it is not
// worth the usual while.

export const BRIEFINGS = {
  1: [
    { slide: 'title', line: 'Gentlemen. Sit down. A neighbour of ours has weeds.' },
    { slide: 'lawn', line: 'They have dandelions, and rockets to put them in. Rockets point up. Our lawns are under up.' },
    { slide: 'low', line: 'Their border radar cannot tell a bomber from a tree. Stay within eighty feet of the treetops, and closer if you hurry. Or behind a hill.' },
    { slide: 'flak', line: 'They have guns. Guns aim where you are going. So do not go there.' },
    { slide: 'silo', line: 'Three silos. Drop when your sight goes green. A shut lid goes bong. It is a milk run. Dismissed.' },
  ],
  2: [
    { slide: 'title', line: 'Gentlemen. Sit down. We face a dandelion gap.' },
    { slide: 'gap', line: 'They have dandelions. We have gravel. This cannot be allowed to continue.' },
    { slide: 'pole', line: 'They now point telegraph poles upward. Stay low, as before.' },
    { slide: 'turn', line: 'If one finds you anyway, wait. Then turn very hard. Telegraph poles are bad at corners.' },
    { slide: 'wing', line: 'We have acquired their gramophone aeroplane. It plays a waltz. Their radar cannot bear it.' },
    { slide: 'skip', line: 'Three silos. Stay on the grass and bounce it in at the front door. Dismissed.', hold: 5 },
  ],
  3: [
    { slide: 'title', line: 'Sit down. Nobody is to say the word. Crabgrass. I have said it. Sit down.' },
    { slide: 'crabgrass', line: 'Crabgrass has been mentioned. At a very high level. By my wife.' },
    { slide: 'jet', line: 'You will take the B-47. Six jets. The throttle answers on Tuesdays and it turns like a wardrobe.' },
    { slide: 'short', line: 'They have short poles now, which see into the hedges. Only a hill will save you. Get behind one.' },
    { slide: 'hunter', line: 'We have found a radar hunter in a shed. It dives on whatever is looking at you. It is very rude.' },
    { slide: 'toss', line: 'Silos. Pull up, throw it, leave. Dismissed.', hold: 4 },
  ],
  4: [
    { slide: 'title', line: 'Close the blinds. They are moving the moles at night.' },
    { slide: 'moles', line: 'Moles. Toward my lawn. I have heard them. Nobody else has, which shows how good they are.' },
    { slide: 'lights', line: 'So we go at night. They have very large torches. If one finds you, get out of it.' },
    { slide: 'mig', line: 'Then a MiG will call. Turn hard when he shoots, or hide in the mist, or among the cabbages.' },
    { slide: 'friends', line: 'Fighters will escort you, and a rubber bomber will follow. Do not confuse them.' },
    { slide: 'string', line: 'The usual, in one go. One button. Dismissed.', hold: 3.5 },
  ],
  5: [
    { slide: 'title', line: 'We have followed Pomidorov home. He has a garden. He goes there on purpose.' },
    { slide: 'gardens', line: 'He gardens. You see? He GARDENS. Look at his hands. Look at what he is holding.' },
    { slide: 'wide', line: 'So you will take the B-52. Eight jets. It is wider than the gaps between the trees. That is the trees\' problem.' },
    { slide: 'long', line: 'They have a long pole now. It sees you from the next province. It does not see you down in the jam.' },
    { slide: 'wash', line: 'One very big bomb a silo, on a parachute. It goes where the wind goes. Watch his washing. Drop upwind, then leave. Leave a lot. Dismissed.', hold: 7.5 },
  ],
  6: [
    { slide: 'title', line: 'Nobody has slept. Sit down. Stand up. There is a patch on the croquet lawn.' },
    { slide: 'patch', line: 'A brown patch. By the third hoop. It was green on Tuesday. I have put a guard on it.' },
    { slide: 'everyone', line: 'He will have everything out today. Long poles, short poles, guns, his cousin. So we send everybody too.' },
    { slide: 'train', line: 'And he has put the silos on a train. A TRAIN. Their lids come up one at a time. Put one in whichever is open. Dismissed. Not you, Patch.', hold: 7 },
  ],
  7: [
    { slide: 'title', line: 'There is no reason for this one. You have stopped asking, and I am grateful.' },
    { slide: 'atom', line: 'The X-6. It runs on an atom. It need never land. We did not think about that as much as we might.' },
    { slide: 'hot', line: 'Fast makes it hot. Hot makes the bombs have ideas. Cool off in clouds, and over lakes. Never say "hot" near the bombs.' },
    { slide: 'last', line: 'One pass. Very fast. Three silos. The last bomb sticks a little. I expect somebody will think of something.', hold: 6.5 },
  ],
};

export const SECONDS_A_SLIDE = 5.5;
