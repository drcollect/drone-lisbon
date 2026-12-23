// Every word of the street stories, in one place. Change what you like here: nothing else depends on the wording.
// title and line appear when a story is found; other endings of the same story stand beside them. {hi} becomes Bom dia, Boa tarde or Boa noite.
import { PL } from '../place.js';
const CENTRE = {
  window: { title: 'The ground-floor window', line: 'She has watched this street for sixty years. Something looking back at her is new.',
    says: ['{hi}! The door is downstairs, like for everybody else.', 'You again? Good. You are quieter than the scooters.', 'If you are the pharmacy, leave it on the sill.', 'Closer. No, not that close.', 'My cousin also came in through a window once. He had a plaster cast after that.', 'If you see a cat up by the castle, tell him lunch is at one.', 'You could at least dust the shutters while you are there.', 'From up there, can you see who took my parking space?', 'I am not looking out of the window. I am airing the room.'] },
  fado: { title: 'Between two verses', line: 'She stops singing and lets the guitar finish the thought. In the doorway, even the propellers seem quieter.', says: ['Shh. Silêncio.', 'Stay. The sad one comes next.', 'You can breathe between the songs.'] },
  tram: { title: 'Só um minuto', line: '“Back in a minute”, said the note on the windscreen. One metre to the right, and the 28 is a tram again.', says: ['It was only one minute.', 'Which minute, though? Yesterday’s?', 'You there, up in the air: can you see him?', 'He is buying bread. I know him. He talks.'], owner: 'Já vai, já vai! Can nobody buy bread any more?' },
  delivery: { title: 'Six warm pastéis', line: 'For Dona Celeste at Largo da Graça. They stay warm for about {min} minutes. The wind is not included.', ask: 'Flying up to Graça? Come down a second, I have something warm.', go: 'Do not eat the sixth one. I counted.', to: 'Pastéis for Graça',
    done: 'Still warm', doneLine: 'Dona Celeste checks the bag with the flat of her hand and says nothing. There is no higher mark. The sixth one is yours.', cold: 'Not quite warm', coldLine: 'Dona Celeste has an oven and no hard feelings. The sixth one is still yours.', late: 'The pastéis have cooled down. Nobody in Graça will tell.', thanks: 'Finally! Sit, sit. No? More for me, then.', later: 'She rang. She says you may come again.', wait: 'He said it would come by air. I thought he was joking.' },
  dog: { title: 'Air defence', line: 'No lead, no name tag. He has seen you off to the end of his street, and will report no losses.' },
  cat: { title: 'The management', line: 'He has not moved today. The wall has been asked to do the same.' },
  photo: { title: 'Both of them, for once', line: 'Four hundred photos of Lisbon, and yours is the only one with both of them in it.', ask: 'Desculpe! One photo of the two of us, from up there? Just hold still a second.', says: ['Say bacalhau!', 'One more? No. That was the one.'], after: 'That is the one we will print.' },
  ball: { title: 'One touch', line: 'Straight back to the kerb. The coach is seven years old and has never seen a pass from the air. She nods once.', waited: 'You waited, and the ball came back by itself. That is the good thing about a city of slopes.', call: 'A bola!', hold: 'Ficas aqui. The ball knows the way.', thanks: 'Boa!', missed: 'The next one will stop. You will see.' },
  sardines: { title: 'Smoke signals', line: 'Sardines are ready when the whole of Alfama knows about it. That was some minutes ago.', says: ['Two minutes. I also said that two minutes ago.', 'On bread. Never with a fork.', 'Do not blow on the coals. Or do. A little to the left.'] },
  cards: { title: 'The long game', line: 'They play for coffee. By now, one of them owes the other a small café.', says: ['Trunfo!', 'Again with the seven?', 'The thing up there has seen your cards.', 'It has not.'] },
  laundry: { title: 'The order of the line', line: 'Sheets towards the street, socks behind, and nobody’s business in the middle.', says: ['Stay a minute. With you they dry twice as fast.', 'Not over the white ones.', 'The wind does the ironing here.'] },
  chess: { title: 'Move forty-one', line: 'White has been thinking since this morning. Black has ordered another coffee.', night: 'It is the middle of the night, and it is still White’s move.', says: ['Hm.', 'No hurry.', 'He is thinking.', 'I was thinking.'] },
  pigeons: { title: 'The census', line: 'He counts the pigeons of Rossio every day. He had got as far as thirty-one.', calm: 'He counts the pigeons of Rossio every day. Thirty-one. Thirty-two, if you count yourself.', says: ['… twenty-nine, thirty …', 'And now again from the beginning.', 'That one is not a pigeon.'] },
};
/** Belém: the same kinds of encounters in other places, with their own words where the place matters. */
const { window: W, delivery: D, dog, cat, photo: F, cards, pigeons: G } = CENTRE, BELEM = {
  delivery: { ...D, line: 'For Senhor Américo, who sells tickets at the tower. They stay warm for about {min} minutes. The wind is not included.', ask: 'Flying down to the tower? Come down a second, I have something warm.', go: 'Do not eat the sixth one. I counted.', to: 'Pastéis for the tower', doneLine: 'Senhor Américo closes the window, opens the bag, and the tower is shut for four minutes. The sixth one is yours.', coldLine: 'Senhor Américo puts them on the radiator, next to yesterday’s. The sixth one is still yours.', late: 'The pastéis have cooled down. Nobody at the tower will tell.', thanks: 'At last. The tower has waited five hundred years, but I have not.', later: 'He rang. He says the tower is open again.', wait: 'They said it would come by air. I have found the cinnamon.' },
  window: { ...W, line: 'The queue for pastéis ends below her window. She has never stood in it, and she has opinions.', says: ['{hi}! The queue is on the other side.', 'Forty minutes, they wait. I have a cousin in the kitchen.', 'With cinnamon. Do not let anybody tell you otherwise.', 'From up there, can you see the end of the queue?', 'They built the monastery in a hundred years. My bathroom took longer.', 'I am not looking out of the window. I am airing the room.'] },
  photo: { ...F, title: 'Everybody in the picture', line: 'Two on foot and a whole crew of stone behind them. Nobody blinked.' },
  dog, cat, cards,
  pigeons: { ...G, line: 'He counts the pigeons of Praça do Império every day. He had got as far as thirty-one.', calm: 'He counts the pigeons of Praça do Império every day. Thirty-one. Thirty-two, if you count yourself.' },
};
export const TALES = PL.id === 'belem' ? BELEM : CENTRE;
export const COUNT = 'Story {n} of {N}', ALL = ['All {N} stories', PL.id ? 'Belém has no secrets left. It will have made new ones by tomorrow.' : 'Lisbon has no secrets left. It will have made new ones by tomorrow.'];
/** What people on the street say. One is chosen at random from every list whose condition holds. */
export const STREET = {
  hey: ['Eh pá! I live here too.', 'Cuidado!', 'Ai! There are eggs in this bag.', 'Devagar, devagar.', 'Mind the hair!', 'Close. Very close. Boa.', 'The sky is up there, you know.'],
  pass: ['{hi}!', 'Am I in the picture?', 'Boa viagem.', 'Is that yours? Whose is it?', 'My grandson has one. It is in the river.', 'Send me the photo!'],
  still: ['It is looking at me.', 'Wait, my good side is the other one.', 'Can it carry shopping?', 'Hello? Is somebody in there?'],
  fast: ['Somebody has a ferry to catch.', 'The river is not going anywhere!'],
  night: ['A star that beeps. Now I have seen everything.', 'Still up? So is the night bus.'],
  early: ['Coffee first. Then flying.'],
};
export const hello = (h) => (h >= 5 && h < 12.5 ? 'Bom dia' : h >= 12.5 && h < 20 ? 'Boa tarde' : 'Boa noite');
