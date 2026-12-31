import { Desk, type Drawing, type Prepared } from './desk.ts';

const b = new Desk(53, 'casual');
const NOTE = 196;
const [LEFT, RIGHT] = [1500, 14500];
/** A string that moves, between two places. */
const belly = (from: number, to: number, y: number, high: number, look = {}): Drawing => {
  const bow = (side: number) =>
    b.curve(
      Array.from(
        { length: 13 },
        (_, i) => [from + ((to - from) * i) / 12, y + side * high * Math.sin((i / 12) * Math.PI)] as const,
      ),
      { width: 48, press: 0.62, speed: 14, ...look },
    );
  return b.together(bow(-1), bow(1));
};
const post = (x: number, y: number) =>
  b.line(
    [
      [x, y - 620],
      [x, y + 620],
    ],
    { width: 90 },
  );

b.wait(1800)
  .say('Good evening. I have brought an {ood|oud} today. Listen.')
  .pluck(NOTE, 2600)
  .say('That was one single string.| Let us see how many notes are in it.', b.write('One string, many notes', 750, 1400, 1000))
  .say(
    'It is fixed here,| and here,| and in between it is free.|',
    post(LEFT, 3700),
    post(RIGHT, 3700),
    b.line(
      [
        [LEFT, 3700],
        [RIGHT, 3700],
      ],
      { width: 50, speed: 14 },
    ),
  )
  .say('When I pluck it, it goes up and down so fast that you see a belly.|', belly(LEFT, RIGHT, 3700, 620, { colour: 'sky' }))
  .pluck(NOTE, 1800)
  .say(
    'This one goes up and down a hundred and ninety-six times in a second. We say, a hundred and ninety-six {hurts|hertz}.|',
    b.write('196 times a second = 196 hertz', 5900, 5350, 720, { colour: 'yellow' }),
  )
  .hard(1.5)
  .say(
    'Now I press my finger here, exactly in the middle.|',
    b.together(
      b.arrow(
        [
          [8000, 2150],
          [8000, 3560],
        ],
        { colour: 'coral' },
        260,
      ),
      b.write('½', 8250, 2850, 900, { colour: 'coral' }),
    ),
  )
  .say(
    'Only this half can move now.|',
    b.together(post(8000, 7300), post(RIGHT, 7300), belly(8000, RIGHT, 7300, 520, { colour: 'sky' })),
  )
  .vote(
    {
      text: 'The whole string gives 196 hertz. I press it in the middle. What do we hear?',
      options: ['98 hertz', '196 hertz', '392 hertz'],
      right: 2,
    },
    {
      first: [4, 2.4, 3.6],
      second: [0.8, 0.6, 9],
      reasons: [
        'It is half the string, so it must be half the number.',
        'It is the same string, so it is the same note.',
        'The short piece has less to move, so it is quicker.',
      ],
    },
    {
      question: 'What do we hear? Half of it, the same, or twice as much? Please vote.',
      talk: 'We have three opinions, and only one string. Please talk to somebody who thinks something else.',
      again: 'And now please vote again.',
    },
  )
  .say('Let us ask the {ood|oud}. First the whole string.')
  .pluck(NOTE, 1900)
  .say('And now one half of it.')
  .pluck(NOTE * 2, 1900)
  .say(
    'It is higher. Twice as many times, three hundred and ninety-two.|',
    b.write('392 hertz', 2600, 7300, 900, { colour: 'yellow' }),
  )
  .say(
    'Half the length, twice the frequency. Please write that down.|',
    b.write('half the length, twice the frequency', 750, 8650, 720, { colour: 'leaf' }),
  )
  .say('And did you notice something? The two sound almost like the same note. We call this an octave.')
  .say('Other parts of the string sound good as well. A new board, please.')
  .page()
  .say(
    'This is the whole string,| and this is one half,| the octave.|',
    b.line(
      [
        [900, 1500],
        [12900, 1500],
      ],
      { width: 90, speed: 18 },
    ),
    b.line(
      [
        [900, 6900],
        [6900, 6900],
      ],
      { width: 90, speed: 18, colour: 'coral' },
    ),
    b.write('1/2   octave', 7300, 7150, 820, { colour: 'coral' }),
  )
  .say(
    'If two thirds of it can move,| we hear this.',
    b.together(
      b.line(
        [
          [900, 5100],
          [8900, 5100],
        ],
        { width: 90, speed: 18, colour: 'yellow' },
      ),
      b.write('2/3', 9300, 5350, 820, { colour: 'yellow' }),
    ),
  )
  .pluck(NOTE * 1.5, 1800)
  .say(
    'That is a fifth.| And with three quarters of it,|',
    b.write('fifth', 11000, 5350, 820, { colour: 'yellow' }),
    b.together(
      b.line(
        [
          [900, 3300],
          [9900, 3300],
        ],
        { width: 90, speed: 18, colour: 'sky' },
      ),
      b.write('3/4', 10300, 3550, 820, { colour: 'sky' }),
    ),
  )
  .pluck((NOTE * 4) / 3, 1800)
  .say('a fourth.|', b.write('fourth', 12000, 3550, 820, { colour: 'sky' }))
  .asks(0, 'Who has found out that these parts sound good?')
  .say(
    'People in Greece did, with a single string on a board. And later {al farabi|Al-Farabi}, who played the {ood|oud} himself, and wrote a thick book about it, more than a thousand years ago.',
  )
  .hard(1.3)
  .say(
    'One half, two thirds, three quarters. They are always small numbers.| Our ears like small numbers.',
    b.write('small numbers sound good', 900, 8500, 900, { colour: 'leaf' }),
  )
  .types('Is that why a guitar has a fret exactly in the middle?')
  .say(
    'Yes, there is a good question about the guitar. The twelfth fret is exactly in the middle of the string. Measure it at home.',
  )
  .say('And now all of them, one after the other.')
  .pluck(NOTE, 700)
  .pluck((NOTE * 4) / 3, 700)
  .pluck(NOTE * 1.5, 700)
  .pluck(NOTE * 2, 2600)
  .say('That was it for today. If you have a guitar, an {ood|oud}, or only a rubber band, try it tonight. Good night.')
  .wait(2800);

export default { slug: 'string', title: 'One string, many notes', voice: 1, steps: b.steps } satisfies Prepared;
