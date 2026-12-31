import { Desk, type Prepared } from './desk.ts';

const b = new Desk(23, 'casual');
const [TOP, LOW] = [3500, 6300];

b.wait(1200)
  .say('Good evening. Come in, and sit down.')
  .say(
    'Last week somebody told me that all the lights at home went out, just when two kettles were on. Today we find out why.|',
    b.write('Why a fuse blows', 750, 1350, 1000),
  )
  .say(
    'Let us draw a ring. This is the socket in your wall.|',
    b.together(
      b.line([
        [900, 3900],
        [2300, 3900],
        [2300, 5900],
        [900, 5900],
        [900, 3900],
      ]),
      b.line(
        [
          [1600, 4250],
          [1600, 4650],
        ],
        { width: 90 },
      ),
      b.line(
        [
          [1230, 5250],
          [1450, 5250],
        ],
        { width: 90 },
      ),
      b.line(
        [
          [1750, 5250],
          [1970, 5250],
        ],
        { width: 90 },
      ),
    ),
  )
  .say(
    'A wire goes from here to the lamp,| and another one comes back.|',
    b.line(
      [
        [1600, 3880],
        [1600, TOP],
        [7300, TOP],
        [7300, 4350],
      ],
      { colour: 'coral' },
    ),
    b.line(
      [
        [7300, 5450],
        [7300, LOW],
        [1600, LOW],
        [1600, 5920],
      ],
      { colour: 'sky' },
    ),
  )
  .say(
    'And here is the lamp.|',
    b.together(b.circle(7300, 4900, 540, { colour: 'yellow' }), b.cross(7300, 4900, 370, { colour: 'yellow' })),
  )
  .say(
    'The current runs around in this ring.| Around and around, all the time.',
    b.together(
      b.arrow(
        [
          [2450, 3130],
          [3850, 3110],
        ],
        { colour: 'coral' },
        240,
      ),
      b.arrow(
        [
          [5600, 6680],
          [3900, 6700],
        ],
        { colour: 'sky' },
        240,
      ),
    ),
  )
  .say(
    'It is pushed by the voltage. Here at home, that is two hundred and thirty volts.|',
    b.write('230 volts', 750, 7700, 760, { colour: 'yellow' }),
  )
  .say('Now, every wire gets a little warm when current flows through it. A little is fine. A lot is a fire.')
  .say(
    'How much flows depends on the machine, and we can work it out.|',
    b.write('current = power ÷ voltage', 8900, 1350, 620, { colour: 'yellow' }),
  )
  .hard(2)
  .say('Take a kettle. On its bottom it says two thousand three hundred watts.|', b.write('kettle: 2300 watts', 8900, 2750, 700))
  .say(
    'Two thousand three hundred,| divided by two hundred and thirty.| That is ten amperes.|',
    b.write('2300', 8900, 3950, 760),
    b.write('÷ 230', 10550, 3950, 760),
    b.together(b.write('= 10 A', 12850, 3950, 760, { colour: 'leaf' }), b.under(13300, 4200, 1500, { colour: 'leaf' })),
  )
  .say(
    'So a kettle draws ten. Now somebody puts a second one on the same cord. Twenty.|',
    b.write('2 kettles: 20 A', 8900, 5250, 760, { colour: 'coral' }),
  )
  .say('And this cord was made for thirteen.|', b.write('the cord: 13 A', 8900, 6450, 760))
  .say('It gets hot, under the carpet, where nobody sees it.')
  .say(
    'So we build in something that gives up first. A very short piece of very thin wire,| right here, in the way of the current.|',
    b.together(
      b.sponge(
        [
          [4350, TOP],
          [5650, TOP],
        ],
        560,
      ),
    ),
    b.together(
      b.line(
        [
          [4350, TOP - 330],
          [5650, TOP - 330],
          [5650, TOP + 330],
          [4350, TOP + 330],
          [4350, TOP - 330],
        ],
        { colour: 'yellow' },
      ),
      b.curve(
        [
          [4350, TOP],
          [4680, TOP - 90],
          [5000, TOP + 90],
          [5320, TOP - 90],
          [5650, TOP],
        ],
        { width: 40 },
      ),
      b.write('fuse', 4550, TOP + 1000, 640, { colour: 'yellow' }),
    ),
  )
  .say(
    'When there is too much, this little wire melts.| The ring is open, and everything stops.|',
    b.sponge(
      [
        [4800, TOP],
        [5200, TOP],
      ],
      420,
    ),
    b.together(
      b.sponge(
        [
          [2400, 3130],
          [3850, 3110],
        ],
        480,
      ),
      b.sponge(
        [
          [5700, 6690],
          [3800, 6690],
        ],
        480,
      ),
    ),
  )
  .vote(
    { text: 'A kettle of 2,300 watts, at 230 volts. Which fuse belongs in its plug?', options: ['3 A', '5 A', '13 A'], right: 2 },
    {
      first: [4, 2.6, 3.4],
      second: [0.8, 0.7, 9],
      reasons: [
        'The smaller the fuse, the safer it is.',
        'Five sounds like enough for a kettle.',
        'It draws ten, so the others would blow at once.',
      ],
    },
    {
      question: 'Now you. A kettle has two thousand three hundred watts. Which fuse belongs in its plug?',
      talk: 'Not everybody agrees. Please talk to somebody who has taken another one. Who is right, and why?',
      again: 'And now once more, please.',
    },
  )
  .say(
    'Ten amperes have to go through. A fuse for three would blow the moment you switch it on. So we take the next one above ten, and that is thirteen.|',
    b.write('10 A → a fuse of 13 A', 8900, 7750, 760, { colour: 'leaf' }),
  )
  .asks(1, 'My uncle has put a piece of wire in, because it blew every day. Is that bad?')
  .say('Thank you for this question. Yes, that is very bad. Let us take a new board for it.')
  .page()
  .say(
    'Never do that. Please.|',
    b.together(
      b.write('never a piece of wire!', 1200, 2100, 1250, { colour: 'coral' }),
      b.under(1200, 2500, 8900, { colour: 'coral' }),
    ),
  )
  .say(
    'The fuse was right, and something else was wrong. Now the wire in the wall is the thinnest one, and nobody can see it when it glows.',
  )
  .hard(1.2)
  .say(
    'If it blows again and again, look for the fault. Pull out all the plugs,| and put them back one after the other.|',
    b.write('1  pull out all the plugs', 1200, 4200, 860),
    b.write('2  put them back, one by one', 1200, 5600, 860),
  )
  .say('The one with which it blows| is the broken one.', b.write('3  the last one is broken', 1200, 7000, 860))
  .types('Is it the same with the switches in the box at home?')
  .say(
    'I see a question about the switches in the box. Yes, they do the same job. Only that you can put them back, and a fuse you have to buy.',
  )
  .say(
    'A fuse that blows is not broken. It has done its work.|',
    b.write('a blown fuse has done its work', 1200, 8450, 860, { colour: 'yellow' }),
  )
  .say('Go home, turn your kettle around, and read what is written there. Good night.')
  .wait(1800);

export default { slug: 'fuse', title: 'Why a fuse blows', voice: 6, steps: b.steps } satisfies Prepared;
