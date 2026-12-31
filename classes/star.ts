import { Desk, type Drawing, type Prepared } from './desk.ts';

const b = new Desk(37, 'tech');
const [X, Y, R] = [4500, 5250, 2950];
type At = [number, number];
/** The point with this number on a circle, the first one at the top. */
const at = (n: number, x = X, y = Y, r = R): At => [x + r * Math.sin((n * Math.PI) / 4), y - r * Math.cos((n * Math.PI) / 4)];
const square = (first: number, x = X, y = Y, r = R) => [0, 2, 4, 6, 8].map((n) => at(first + n, x, y, r));
/** The outline of the star: eight points, and the eight corners between them. */
const outline = (x: number, y: number, r: number): At[] =>
  Array.from({ length: 17 }, (_, i) => at(i / 2, x, y, i % 2 ? r * 0.7654 : r));
const star = (x: number, y: number, r: number, look = {}): Drawing => b.line(outline(x, y, r), { speed: 20, ...look });
const through = (n: number) => b.line([at(n), at(n + 4)], { width: 44, press: 0.55 });

const [GX, GY, GR] = [2350, 2450, 1950];
const corners: At[] = [
  [GX, GY],
  [GX + 2 * GR, GY],
  [GX, GY + 2 * GR],
  [GX + 2 * GR, GY + 2 * GR],
];
/** The cross between four stars, for every height from where to where. */
const cross = (y: number): At => {
  const [cx, cy] = [GX + GR, GY + GR];
  const far = Math.abs(y - cy);
  const arm = GR * 0.2929;
  const half = far < arm ? GR - far : Math.max(0, GR - far > arm ? arm : GR - far);
  return [cx - half + 60, cx + half - 60];
};

b.wait(1200)
  .say('Good evening. Today you need a compass and a ruler. No numbers at all.')
  .say('We draw a star with eight points.|', b.write('A star with eight points', 750, 1200, 820))
  .say(
    'You have seen it on tiles, on doors, and on the floors of many mosques. In Arabic it is called {hah-tam|khatam}, the seal.|',
    b.write('khatam = seal', 10700, 1200, 680, { colour: 'yellow' }),
  )
  .say('First, a circle.|', b.arc(X, Y, R, -90, 274))
  .say('Through its middle, a line.| And another one, straight across it.|', through(0), through(2))
  .say(
    'That makes four points. Between them we draw two more lines,| and now there are eight.|',
    b.together(through(1), through(3)),
    b.together(
      ...Array.from({ length: 8 }, (_, n) => {
        const [x, y] = at(n, X, Y, R + 330);
        return b.write(String(n + 1), x - 110, y + 170, 480, { colour: 'coral' });
      }),
    ),
  )
  .say(
    'Now take the first point, and leave out the second. Take the third, the fifth, the seventh, and go back to the first.|',
    b.line(square(0), { colour: 'yellow', width: 70 }),
  )
  .say('What is it? A square that stands on its corner.')
  .say('Now the others. Two, four, six, eight.|', b.line(square(1), { colour: 'sky', width: 70 }))
  .say('It is the same square, only turned a little.')
  .hard(1.4)
  .say(
    'How much is it turned? A whole round is three hundred and sixty degrees.| Divided by eight,| that is forty-five.|',
    b.write('360°', 9100, 3100, 820),
    b.write('÷ 8', 11000, 3100, 820),
    b.write('= 45°', 12700, 3100, 820, { colour: 'leaf' }),
  )
  .say(
    'And now the best part. We follow only the outline,| and forget everything inside.',
    star(X, Y, R, { width: 110, speed: 14 }),
  )
  .say('There it is. Two squares, and nothing else.|', b.write('2 squares = 1 star', 9100, 4650, 820, { colour: 'yellow' }))
  .vote(
    {
      text: 'A wall is full of these stars, and they touch with their points. What is the shape of the gap between four of them?',
      options: ['A square', 'A cross', 'Another star'],
      right: 1,
    },
    {
      first: [4.6, 2.6, 2.8],
      second: [1, 9, 1],
      reasons: [
        'There are four stars around it, so it has four sides.',
        'The points of the stars cut into it from four sides.',
        'It looks like the star itself, only smaller.',
      ],
    },
    {
      question:
        'Now imagine a wall full of these stars. They touch with their points. What is the shape of the gap between four of them?',
      talk: 'Please talk to somebody who sees something else. You may draw it on paper.',
      again: 'And now please vote once more.',
    },
  )
  .say('Let us simply draw it. A new board, please.')
  .page()
  .say(
    'One star, two stars,| and two more below them.|',
    b.together(...corners.slice(0, 2).map(([x, y]) => star(x, y, GR))),
    b.together(...corners.slice(2).map(([x, y]) => star(x, y, GR))),
  )
  .say(
    'And look at what is left in the middle.| A cross with pointed arms.|',
    b.shade(GY, GY + 2 * GR, cross, { colour: 'coral', width: 210, press: 0.5 }),
    b.write('a cross!', 9100, 1500, 900, { colour: 'coral' }),
  )
  .say(
    'Nobody has drawn it. It is always there, between the stars. So a whole wall needs only two kinds of tiles.|',
    b.write('2 kinds of tiles', 9100, 2900, 820),
  )
  .asks(3, 'Does this only work with eight points?')
  .say('No. It works with six, with ten and with twelve. But the angles around every point have to make a full turn.')
  .hard(1.8)
  .say(
    'Look at this place, where two stars touch.| Two points of the stars, and two arms of the crosses. Each of them has ninety degrees.|',
    b.circle(GX + GR, GY, 420, { colour: 'yellow', width: 70 }),
    b.write('90 + 90 + 90 + 90', 9100, 4600, 760),
  )
  .say(
    'That makes three hundred and sixty.| If there were less, you would see a hole. If there were more, the tiles would not fit.',
    b.write('= 360°', 9100, 5800, 820, { colour: 'leaf' }),
  )
  .types('How did they cut the crosses out of clay?')
  .say(
    'I see a question about the tiles. They were pressed into moulds while the clay was wet, and then burned. In Iran, eight hundred years ago.',
  )
  .say(
    'Try it on paper tonight. One circle, two squares.| That is all. See you next week.',
    b.together(
      b.write('1 circle, 2 squares', 9100, 7700, 780, { colour: 'yellow' }),
      b.under(9100, 8030, 6000, { colour: 'yellow' }),
    ),
  )
  .wait(1800);

export default { slug: 'star', title: 'The star with eight points', voice: 4, steps: b.steps } satisfies Prepared;
