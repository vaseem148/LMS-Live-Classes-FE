# Sabbura, the websites

![The start page. On the board a teacher is dividing 360 degrees by eight, next to it a clock says that this visitor is one minute behind the class, and a slider asks how late they come](docs/front.webp)

A school with three doors: one for learners, one for teachers, and one for the office. Its classes are held at a blackboard, and
on the start page one of them is always on. The slider says how late you come in. You see the beginning first, everything goes a
little faster, and after a while you are with the others.

The server, the files a class is made of, and the numbers with a thousand learners are in
[LMS-Live-Classes-BE](https://github.com/vaseem148/LMS-Live-Classes-BE). Both together, with Node 22, pnpm and Rust:

```
cd LMS-Live-Classes-FE && pnpm install && pnpm build
cd ../LMS-Live-Classes-BE && WEB_DIR=../LMS-Live-Classes-FE/dist cargo run --release
```

| Address                          | For                                   | To try it                                       |
| -------------------------------- | ------------------------------------- | ----------------------------------------------- |
| <http://localhost:4029>          | Whoever walks past                    | The class that is on, and the three doors       |
| <http://localhost:4029/learn>    | Learners                              | `noor.rahman`                                   |
| <http://localhost:4029/teach>    | Teachers                              | `mariam.haddad`                                 |
| <http://localhost:4029/office>   | The office                            | `office`                                        |
| <http://localhost:4029/practice> | Whoever would like to break something | A school of your own, with sixty learners in it |
| <http://localhost:4029/check>    | Whoever has been shown a certificate  | The one that lies there                         |

The password is `chalk-and-sponge` at all three doors. While you work on the pages, `pnpm dev` serves them on port 3029 and asks
the server on 4029.

## Coming in late

![A class about fuses. Ravi Kumar thinks that a kettle needs the smallest fuse, and the learner on this screen has just answered him](docs/class.webp)

The voice goes 1.6 times as fast and does not get higher. A pause is over after a quarter of a second, and where nobody speaks the
chalk runs four times as fast. Nothing is left out. How long it takes depends on how much the teacher pauses, so this is measured
in the four classes that come with the school:

| Late by     | The moon | The fuse | The star | The string |
| ----------- | -------: | -------: | -------: | ---------: |
| 30 seconds  |     37 s |     46 s |     43 s |       23 s |
| one minute  |     42 s |     54 s |     45 s |       27 s |
| two minutes |    109 s |     92 s |     83 s |       78 s |

A vote does not wait. It reaches everybody at the same moment, wherever they are in the class. After the first round learners are
put together who have voted differently, as in the picture, and then the same question comes again.

One clock does all of this, and it is the same one that plays a recording: [player.ts](src/sound/player.ts).
[stretch.ts](src/sound/stretch.ts) makes a voice faster without making it higher. It lays short pieces of the voice over each other,
each of them moved to where its waves fit the last one.

## Touching a line

![The class is over. Somebody has touched the words 29.5 days on the board, which are being written again, while the teacher says: One round takes twenty-nine and a half days](docs/touch.webp)

When the class is over, the board is its table of contents. Whoever touches a line hears what was said while it was written, and
sees the board as it was at that moment.

The board is not a video. Every bit of chalk is a short line with the time at which it was drawn, and the graphics card draws all of
them anew whenever something changes ([chalk.ts](src/board/chalk.ts)). So one can jump to any moment, go back, and go close to
the writing without it getting blurred. The dust that stays after the sponge, and the grain of the slate, are drawn there as well.

"Notes" puts a class on paper: every board as it was before it was wiped, with small numbers on it, and next to it what was said.

## On a phone

![Three phones: the chalk draws a square and the learner is half a minute behind, two learners discuss a vote, and the result before and after it](docs/phones.webp)

Nobody can read a blackboard that is as wide as a hand. On a small screen one sees a bit less than half of it, and this part follows
the chalk. It looks 0.4 seconds ahead, and tries to keep the words on the screen that belong together
([follow.ts](src/board/follow.ts)). In the four classes the chalk was on the screen for 97 to 100 % of the time. When the view moves,
a small map of the board shows where it is, always in the half where nobody is writing. Fingers move and zoom it, and one button
shows the whole board.

## The teacher's desk

![The desk of a teacher during a vote. 61 per cent are right, and the page says that this is the moment to let them talk. A place on the board glows where a learner could not follow](docs/desk.webp)

Teachers write with a mouse, a finger or a pen. Whoever would rather type gets handwriting in chalk, one letter after the other.

- `C` is the chalk, `S` the sponge, `T` types, `L` pulls a straight line, `1` to `5` are the colours, and `Ctrl Z` takes back the last
  line.
- A wall chart, a photo or a page of a book can hang on the board. Pasting it or dropping it there is enough. A shared screen goes out
  as pictures, whenever something on it has changed, and one can write on top of it.
- The microphone sends nothing while nobody speaks.
- After the first round of a vote the page says what to do now: explain it again, let them talk, or go on.
- Where somebody was lost, the board glows. After the class there is a list of these places, and who has heard how much of it.
- The line may break. The teacher goes on, and everything is sent as soon as it is back. On a second device, one button takes the
  chalk over there.

## Between the classes

![The first page of a learner. A class is on, eleven questions come back today, and the courses hang from a rail as black wall charts](docs/today.webp)

Lessons are short. Their figures are cut out of the wall chart that hangs next to them, and whoever touches one sees the whole
chart. The questions of a lesson come back shortly before one would have forgotten the answers. A test has ten of them and twenty
minutes. When the line breaks in the middle of it, the answers wait on the page until they can be sent.

![The timetable of the office. A class is being pulled to Thursday, and says that twelve learners have another one at that time](docs/week.webp)

In the office a class is pulled to another time, and says on the way who would be kept away. New learners are a list of names that
one pastes. Out come slips of paper to cut apart, each with an ID, a first password, and a square for the camera of a phone.

![A certificate with a part of the wall chart about bread, a rosette, and a square that can be scanned](docs/certificate.webp)

The rosette is drawn from the signature, so there are no two alike. The check happens in the browser
([certificate.ts](src/lib/certificate.ts)) and needs no network, once a browser has been on `/check`.

## Weight, and who can use it

On a phone the start page loads 274 KB, and 102 of them are all the scripts, with Vue, the router, the board and the voice. Then
comes the class that is on: 390 to 550 KB for three or four minutes of chalk and speech.

Every page was looked at in six widths from 320 to 1920 pixels, and checked with axe against WCAG 2.2 AA. The timeline, the timetable
and all seven kinds of questions can be used with the keyboard. What is painted on a wall chart is also there in words, and the
prepared classes have captions.

## Where things come from

- The six wall charts are painted by programs in [charts](charts): first a drawing, then brush strokes over it, large ones for the
  ground and small ones wherever something is still missing, as in
  [Hertzmann 1998](https://doi.org/10.1145/280814.280951).
- The four prepared classes are texts and drawings in [classes](classes). The voices are synthetic, from
  [Supertonic 3](https://github.com/supertone-inc/supertonic) (OpenRAIL-M) on an ordinary computer. The learners are made up.
- The chalk handwriting is EMS Tech and EMS Casual Hand, two fonts made of single lines
  ([OFL](src/board/hands/OFL.txt)). The type is Besley and Atkinson Hyperlegible Next, also under the OFL.
- `opus-decoder` reads the voice, `@noble/ed25519` checks signatures, `uqr` draws the squares. There is no component library.

## Checks

```
pnpm typecheck && pnpm lint && pnpm test
pnpm build && pnpm drive class pictures
```

`pnpm drive` starts a server of its own and goes to school in real browsers. The journeys can run at the same time:

| Journey  | What happens                                                                                                                                                               |
| -------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `class`  | A teacher, a learner whose line is cut, and a late one with a slip and a phone. Chalk, both rounds of a vote, a question, the word, the report, and a line that is touched |
| `teach`  | A lesson is written with its questions, moved and deleted. A class is planned, moved and cancelled                                                                         |
| `learn`  | The questions of the day, a lesson, a test whose line is cut, all seven kinds of questions, and a certificate, which is checked, forged and taken back                     |
| `office` | A clash is moved out of the way, new learners come in with their slips, one has forgotten the password, a class is pulled to another time and back                         |
| `open`   | The start page, for somebody who comes late, and a class that goes on in a practice school                                                                                 |
| `pages`  | 34 pages in six widths, with axe                                                                                                                                           |
| `weight` | What a phone has to load                                                                                                                                                   |

They run in Chrome or Edge. Firefox and Safari were not tried. Speaking needs a browser that can encode Opus; in one that cannot, a
teacher can still write, and is told so.

MIT, see [LICENSE](LICENSE).
