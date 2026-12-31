import { Desk, type Prepared } from './desk.ts';

const b = new Desk(11, 'tech');
const [EX, EY, WAY] = [9300, 5000, 2500];

b.wait(1200)
  .say('Good evening, everybody. Good to see you.')
  .say('Today we look at the moon.|', b.write('The moon', 750, 1250, 880))
  .say('It has another face every night. Sometimes it is round, sometimes it is thin, and sometimes it is not there at all.')
  .say(
    'How can that be? Let us draw it.| Far away on the left there is the sun.|',
    b.arc(-500, 5000, 2300, -66, 66, { colour: 'yellow', width: 76 }),
    b.write('sun', 420, 5200, 640, { colour: 'yellow' }),
  )
  .say(
    'Its light| comes from there, and it comes from there all the time.',
    b.together(
      ...[3150, 5000, 6850].map((y) =>
        b.arrow(
          [
            [2350, y],
            [4000, y + 10],
          ],
          { colour: 'yellow' },
          260,
        ),
      ),
    ),
  )
  .say(
    'Here in the middle is the earth.| That is where we are.|',
    b.circle(EX, EY, 560, { colour: 'sky', width: 70 }),
    b.write('we', EX - 330, EY + 150, 520, { colour: 'sky' }),
  )
  .say(
    'And the moon goes around us,| once in a month.',
    b.dashes(b.arc(EX, EY, WAY, -80, 275, { width: 46, press: 0.6 }), 210, 190),
  )
  .say('Let us put it here first, on the right.|', b.circle(EX + WAY, EY, 390))
  .say(
    'The moon does not shine by itself. It is a ball of grey rock. So only the side that looks at the sun is bright.|',
    b.moon(EX + WAY, EY, 390, 'left', 0, { colour: 'white' }),
  )
  .say(
    'And that is always one half of it. Always. Please write that down.|',
    b.together(
      b.write('half of it is always lit', 6400, 1250, 640, { colour: 'yellow' }),
      b.under(6400, 1510, 6500, { colour: 'yellow' }),
    ),
  )
  .say(
    'Now we stand on the earth, and look at this moon.| Which side do we see?',
    b.dashes(
      b.arrow(
        [
          [EX + 700, EY],
          [EX + WAY - 520, EY],
        ],
        { colour: 'sky', width: 46 },
        220,
      ),
      170,
      130,
    ),
  )
  .say('The bright one, all of it. So this is the full moon.|', b.write('full moon', EX + WAY + 640, EY + 150, 560))
  .hard(1.6)
  .say(
    'Now it gets interesting. The moon goes on, and two weeks later it is here,| between the sun and us.',
    b.together(b.circle(EX - WAY, EY, 390), b.moon(EX - WAY, EY, 390, 'left', 0)),
  )
  .vote(
    {
      text: 'The moon stands between the sun and us. What do we see of it?',
      options: ['A full moon', 'A half moon', 'Nothing at all'],
      right: 2,
    },
    {
      first: [2.4, 3.6, 4],
      second: [0.5, 1.2, 9],
      reasons: [
        'It is closest to the sun there, so it must be the brightest.',
        'One half of it is lit, so we see a half moon.',
        'The bright half looks at the sun, and we are on the other side.',
      ],
    },
    {
      question: 'What do we see of it now? Please vote.',
      talk: 'I can see that you do not agree, and that is good. Please turn to somebody who thinks something else, and tell each other why.',
      again: 'And now please vote once more.',
    },
  )
  .say(
    'Thank you. Let us look. The sun is over there, so this half is bright. But we are here, and we look at the other half.|',
    b.dashes(
      b.arrow(
        [
          [EX - 700, EY],
          [EX - WAY + 520, EY],
        ],
        { colour: 'sky', width: 46 },
        220,
      ),
      170,
      130,
    ),
  )
  .say('It is dark. We see nothing at all.| That is the new moon.', b.write('new moon', EX - WAY - 3000, EY + 1080, 560))
  .asks(2, 'But what about the shadow of the earth? Does that not make the moon dark?')
  .say('Ah, I am glad that you ask. Almost everybody thinks so. Where is the shadow of the earth?')
  .say(
    'It points away from the sun,| out there to the right. When a full moon goes through it, that is an eclipse, and that is another evening.',
    b.together(
      b.line(
        [
          [EX + 200, EY - 560],
          [15800, EY - 260],
        ],
        { colour: 'coral', width: 46, press: 0.6 },
      ),
      b.line(
        [
          [EX + 200, EY + 560],
          [15800, EY + 260],
        ],
        { colour: 'coral', width: 46, press: 0.6 },
      ),
    ),
  )
  .say(
    'But the new moon is on the other side, far away from any shadow. The dark half is dark because it is night there.|',
    b.write('dark = it is night there', 6300, 8450, 560, { colour: 'coral' }),
  )
  .say(
    'And when the moon is up here?| Then we look at it from the side.|',
    b.together(b.circle(EX, EY - WAY, 390), b.moon(EX, EY - WAY, 390, 'left', 0)),
    b.dashes(
      b.arrow(
        [
          [EX, EY - 700],
          [EX, EY - WAY + 520],
        ],
        { colour: 'sky', width: 46 },
        220,
      ),
      170,
      130,
    ),
  )
  .say(
    'We see one half of the bright half. That is a quarter of the whole ball, and so it has its name.|',
    b.write('quarter', EX + 620, EY - WAY + 150, 560),
  )
  .say('So the light never changes. Only the place changes from which we look.')
  .say('Let us take the next board.')
  .page()
  .say(
    'What happens in between? We begin with the new moon,| and we see nothing.',
    b.circle(1900, 3300, 1050, { width: 46, press: 0.5 }),
  )
  .say(
    'After a few days there is a thin crescent.|',
    b.together(b.circle(5950, 3300, 1050, { width: 46, press: 0.5 }), b.moon(5950, 3300, 1050, 'right', -0.62)),
  )
  .say(
    'After one week, half of what we see is bright.|',
    b.together(b.circle(10000, 3300, 1050, { width: 46, press: 0.5 }), b.moon(10000, 3300, 1050, 'right', 0)),
  )
  .say(
    'And after two weeks it is full.|',
    b.together(b.circle(14050, 3300, 1050, { width: 46, press: 0.5 }), b.moon(14050, 3300, 1050, 'right', 1)),
  )
  .say(
    'Then the same thing backwards,| until it is gone again. One round takes twenty-nine and a half days.|',
    b.arrow(
      [
        [14050, 4700],
        [11500, 5350],
        [8000, 5520],
        [4500, 5350],
        [1950, 4700],
      ],
      { colour: 'yellow' },
      380,
    ),
    b.write('29.5 days', 6700, 5250, 640, { colour: 'yellow' }),
  )
  .hard(1.2)
  .say(
    'And this is how you know where in the month you are. If you see the moon in the evening,| it is growing.|',
    b.write('evening:', 900, 6950, 620, { colour: 'sky' }),
    b.write('it grows', 4200, 6950, 620),
  )
  .say(
    'If you see it in the morning,| on your way to work, it is shrinking.|',
    b.write('morning:', 900, 8000, 620, { colour: 'coral' }),
    b.write('it shrinks', 4200, 8000, 620),
  )
  .types('Why does the crescent lie on its back here?')
  .say(
    'And in Dubai, by the way, the thin moon likes to lie on its back,| like a little boat.',
    b.together(b.arc(11700, 6350, 1050, 0, 180, { width: 64 }), b.arc(11700, 6350, 1050, 180, 0, { width: 54 }, 0.4)),
  )
  .say(
    'I see a question. Why does it do that? Because we live close to the equator. The sun goes down almost straight here, and the moon follows it.',
  )
  .say('That was it for today. Tonight, please go outside and look for it.')
  .say(
    'And ask yourself only one thing. Where is the sun now?| Then you know the rest. Good night.',
    b.write('Where is the sun?', 8700, 8500, 760, { colour: 'yellow' }),
  )
  .wait(1800);

export default { slug: 'moon', title: 'Half of it is always lit', voice: 4, steps: b.steps } satisfies Prepared;
