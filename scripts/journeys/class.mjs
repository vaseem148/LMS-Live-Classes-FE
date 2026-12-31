// A class: a teacher at the board, a learner who comes in time and loses the line, and another one with a slip and a phone.
// The made-up learners of a practice school come as well, so nothing here depends on being alone.
export default async function ({ check, door, look, cable, sleep, port }) {
  const mariam = await door('teach', { name: 'mariam', width: 1440, height: 900 });
  const { page, school: key } = mariam;

  // ---- it begins
  await mariam.press('Teach now');
  await mariam.type('What it says on the door', 'Why the moon has faces');
  await mariam.press('Open the class');
  await mariam.sees('On, 0:', '.tag');
  await mariam.press('Speak', '.tools button');
  await mariam.sees('They hear you', '.tools');
  const id = Number(new URL(page.url()).pathname.split('/').at(-1));
  const { course } = await mariam.ask('GET', `/api/teach/classes/${id}`);
  check(id > 0 && !!course, 'the class is on, with the microphone');

  const wire = await cable(port + 1);
  const noor = await door('learn', { name: 'noor', key, from: wire.web, width: 1440, height: 900 });
  await (await noor.page.waitForSelector(`.now a[href="/learn/classes/${id}"]`)).click();
  await noor.until('the board', () => document.querySelector('.slate canvas'));
  await mariam.press('', 'aside .here');
  await mariam.sees('Noor Rahman', 'aside .people');

  // Somebody whom the office has just written into its book.
  const office = await door('office', { key });
  const { slips } = await office.ask('POST', '/api/office/people', { site: 'learn', names: ['Omar Saleh'], courses: [course] });
  const [slip] = slips;
  const late = await look('late', `/learn/enter?id=${slip.login}&school=${key}`, { width: 390, height: 844 });
  await late.type('Password', slip.password);
  await late.press('Come in');
  await late.type('The password that you have now', slip.password);
  await late.type('A new one', 'seven dry sponges');
  await late.press('Save it');
  await late.until('the first page', () => location.pathname === '/learn');
  await late.go(`/learn/classes/${id}`);
  await mariam.sees(slip.name, 'aside .people');
  check(true, `${slip.name} has come in with a slip and a password of their own`);

  // ---- chalk
  const box = await (await page.$('.slate canvas')).boundingBox();
  const at = ([x, y]) => [box.x + box.width * x, box.y + box.height * y];
  /** A line by hand, about as fast as people draw. */
  async function draw(...points) {
    await page.mouse.move(...at(points[0]));
    await page.mouse.down();
    for (const point of points.slice(1)) await page.mouse.move(...at(point), { steps: 14 });
    await page.mouse.up();
  }
  const writes = () => document.querySelector('.slate .chalk')?.style.opacity === '1';
  await sleep(1500);
  const since = performance.now();
  const seen = noor.page.waitForFunction(writes, { polling: 'raf' }).then(() => performance.now() - since);
  await draw([0.08, 0.2], [0.28, 0.2], [0.28, 0.5], [0.08, 0.5], [0.08, 0.2]);
  const after = Math.round(await seen);
  // It is less than a second here. A machine without a graphics card, with other work to do, may take a little longer.
  check(after < 4000, `the chalk moves on the other screen after ${after} ms, at the same time as the voice`);

  // ---- a vote, a talk, and another vote
  await mariam.press('Ask the class');
  await mariam.type('Question', 'What do we see of a new moon?');
  await mariam.type('Answer A', 'All of it');
  await mariam.type('Answer B', 'Nothing');
  await page.click('input[name=right][value="1"]');
  await mariam.press('Ask', 'dialog form > button.btn:not(.bare)');
  await noor.press('A', 'aside .vote .options button');
  await late.press('B', 'aside .vote .options button');
  await mariam.press('Let them talk');
  await Promise.all([noor, late].map((window) => window.sees('Tell each other why', 'aside .vote .partner:last-of-type')));
  await noor.type('Why do you think so?', 'The sun is behind it');
  await noor.press('Send', 'aside .vote button');
  await noor.sees('The sun is behind it', 'aside .vote .said');
  await mariam.press('Vote again');
  await noor.sees('Have you changed your mind?', 'aside .vote');
  await noor.press('B', 'aside .vote .options button');
  await late.press('B', 'aside .vote .options button');
  await noor.sees('You can still change it', 'aside .vote');
  await mariam.press('Show the answer');
  await noor.sees('at the end', 'aside .vote');
  const bars = await noor.page.$$eval('aside .vote .bar span', (all) => all.map((each) => Number(each.innerText)));
  check(
    bars.length === 4 && bars[3] >= 2 && (await noor.text('aside .vote li:nth-child(2) .tag')) === 'right',
    `voted, talked, and voted again: ${bars[1 + 1]} knew it before, and ${bars[3]} after`,
  );

  // ---- what learners can say
  await noor.press('I am lost');
  await mariam.sees('Could not follow', 'aside');
  await noor.type('Your question', 'Is it dark on the other side?');
  await noor.press('Send', '.acts button');
  await mariam.sees('Is it dark on the other side?', 'aside');
  const beside = (text, part) =>
    mariam.page.evaluate(
      (t, p) =>
        [...document.querySelectorAll(p)]
          .find((li) => li.innerText.includes(t))
          .querySelector('button')
          .click(),
      text,
      part,
    );
  await beside('Is it dark on the other side?', '.asked li');
  await noor.sees('You, answered', '.asked');
  await late.press('Raise');
  await mariam.sees(slip.name, '.hands');
  await beside(slip.name, '.hands li');
  await late.sees('You have the word');
  await late.press('Speak', '.word button');
  await late.sees('Everybody can hear you');
  await sleep(1200);
  await mariam.press('Thank you');
  await late.gone('You have the word');
  check(true, 'somebody was lost, somebody has asked, and somebody has had the word');

  // ---- a line that breaks
  wire.cut();
  await noor.sees('The line is broken', 'aside');
  await draw([0.4, 0.2], [0.7, 0.2]);
  await draw([0.4, 0.32], [0.7, 0.32]);
  await sleep(1500);
  await wire.plug();
  await noor.gone('The line is broken', 'aside');
  await noor.until('the chalk of the time without a line', writes);
  await draw([0.4, 0.44], [0.7, 0.44]);
  check(true, 'what was drawn while the line was broken is drawn afterwards');

  // ---- the same learner on another device, much too late
  const phone = await door('learn', { name: 'phone', key, width: 390, height: 844, path: `/learn/classes/${id}` });
  await phone.sees('behind', '.late h2');
  const behind = () =>
    phone.page.$eval('.late h2', (h2) =>
      h2.innerText
        .match(/(\d+):(\d+)/)
        .slice(1)
        .reduce((sum, n) => sum * 60 + Number(n), 0),
    );
  const [first] = [await behind(), await sleep(8000)];
  const second = await behind();
  check(first >= 9 && first - second >= 2, `who comes ${first} s late is only ${second} s behind after 8 s of listening`);
  const names = await mariam.page.$$eval('aside .people span', (all) => all.map((each) => each.innerText));
  check(names.filter((each) => each === 'Noor Rahman').length === 1, 'two devices of one learner are one learner');
  await Promise.all([mariam, noor, phone].map((window) => window.picture(`class-${window.name}`)));

  // ---- the end
  await mariam.press('End the class', 'header button');
  await mariam.press('End the class', 'dialog button');
  await mariam.sees('Who has heard how much');
  await noor.sees('The class is over');
  await phone.sees('The class is over');
  const place = () => phone.text('.time b').then((text) => text.split(':').reduce((sum, n) => sum * 60 + Number(n), 0));
  const [left, later] = [await place(), (await sleep(3000), await place())];
  check(later - left >= 2, `who was behind at the end goes on listening: ${left} s, and three seconds later ${later} s`);
  const register = await mariam.page.$$eval('.register li', (all) =>
    Object.fromEntries(
      all.map((li) => li.innerText.split(/\n+/).map((each) => each.trim())).map(([name, heard]) => [name, heard]),
    ),
  );
  check(
    parseInt(register['Noor Rahman']) > 50 && parseInt(register[slip.name]) > 50,
    `the report knows who has heard how much: ${register['Noor Rahman']} and ${register[slip.name]}`,
  );
  check(
    (await mariam.count('.lost li')) >= 1 && (await mariam.count('aside .bar')) === 4,
    'and where somebody was lost, and both rounds of the vote',
  );
  await mariam.picture('class-report');

  // ---- touching a line
  const theirs = await (await noor.page.$('.slate canvas')).boundingBox();
  await noor.until(
    'the end of the recording',
    () => document.querySelector('.controls .play')?.getAttribute('aria-label') === 'Play',
  );
  await noor.page.mouse.click(theirs.x + theirs.width * 0.55, theirs.y + theirs.height * 0.44);
  const back = await noor.page
    .waitForFunction(
      () =>
        /^(\d+):(\d+)/
          .exec(document.querySelector('.time b').innerText)
          ?.slice(1)
          .reduce((sum, n) => sum * 60 + Number(n), 0) || false,
    )
    .then((found) => found.jsonValue());
  check(back > 10, `who touches the last line hears what was said then, at ${back} s`);
  await noor.press('Notes');
  await noor.until('the printed board', () => document.querySelectorAll('.sheet svg path').length > 3);
  await noor.picture('class-notes');
  check(true, 'the board is on the sheet for printing');
}
