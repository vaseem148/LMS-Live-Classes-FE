// A learner does a lesson, repeats what comes back today, passes a test, and shows the certificate to somebody who does not
// believe in it. In the end the office takes it back.
import { answer } from '../answers.mjs';

export default async function ({ check, door, look, cable, port }) {
  const wire = await cable(port + 1);
  const noor = await door('learn', { name: 'noor', from: wire.web, width: 1440, height: 900 });
  const { page, press, sees, gone, text, count, until, ask, key } = noor;
  await sees('Noor', 'h1');
  const home = await ask('GET', '/api/learn/home');
  check(
    home.courses.filter((one) => one.joined).length === 5 && (await count('.rail li')) === 6,
    'five of the six courses on the wall are hers',
  );

  // ---- a lesson, with a mistake in it
  await press('The moon and the sky', '.rail a');
  await press('Go on');
  await sees('lesson 3 of 5', 'header');
  const forms = await count('form.question');
  const kinds = new Set();
  for (let i = 0; i < forms; i++) {
    const card = `.questions > :nth-child(${i + 1})`;
    kinds.add(await answer(noor, card, i > 0));
    await page.$eval(`${card} .foot button`, (button) => button.click());
    await until('an answer', (part) => document.querySelector(part), `${card} .outcome`);
  }
  const outcomes = await page.$$eval('.outcome', (all) => all.map((one) => one.innerText.trim()));
  check(
    outcomes[0] !== 'Right' && outcomes.slice(1).every((one) => one === 'Right'),
    `${forms} questions of the lesson, and only the first is wrong: ${outcomes.join(', ')}`,
  );
  check((await text('.questions')).includes('It comes back in'), 'every one of them says when it comes back');
  await noor.picture('learn-lesson');
  await press('Go on to lesson 4');
  await sees('lesson 4 of 5', 'header');
  const moon = home.courses.find((one) => one.slug === 'moon').id;
  check((await ask('GET', `/api/learn/courses/${moon}`)).progress.done === 3, 'the lesson is done');

  // ---- the review, with the keyboard
  await noor.go('/learn/review');
  await sees('1 of', '.review header');
  const due = Number((await text('.review header p')).match(/of (\d+)/)[1]);
  check(due > 5 && due < 40, `${due} questions come back today`);
  let tried = 0;
  while (tried < 6) {
    const kind = await answer(noor, 'form.question', tried !== 1);
    kinds.add(kind);
    if (kind === 'number' || kind === 'word') await key('Enter');
    else await page.$eval('form.question .foot button', (button) => button.click());
    await sees(tried === 1 ? 'ight' : 'Right', '.outcome');
    tried++;
    await until('the button to have the keyboard', () => document.activeElement?.id === 'on');
    await key('Enter');
    await sees(`${tried + 1} of ${due}`, '.review header');
  }
  check((await count('.marks .right')) === 5 && (await count('.marks .wrong')) === 1, 'five were known, one was not');
  const days = (await ask('GET', '/api/learn/review')).days;
  check(days[0][0] === 0 && days[0][1] <= due + 2 - 5, `after that ${days[0][1]} are left for today`);

  // ---- another course, with the kinds of questions that do not come up in every test
  await noor.go('/learn');
  await press('Join', '.rail button');
  await until('its page', () => location.pathname.startsWith('/learn/courses/'));
  const joined = home.courses.find((one) => page.url().endsWith(`/courses/${one.id}`));
  for (const { id } of (await ask('GET', `/api/learn/courses/${joined.id}`)).lessons) {
    const { questions } = await ask('GET', `/api/learn/lessons/${id}`);
    for (const kind of ['place', 'pairs', 'order', 'word']) {
      const at = kinds.has(kind) ? -1 : questions.findIndex((one) => one.kind === kind);
      if (at < 0) continue;
      await noor.go(`/learn/lessons/${id}`);
      const card = `.questions > :nth-child(${at + 1})`;
      await until(
        'the question',
        (part) =>
          [...document.querySelectorAll(`${part} .foot button, ${part} img`)].every((one) => one.complete !== false) &&
          document.querySelector(part),
        card,
      );
      kinds.add(await answer(noor, card));
      await page.$eval(`${card} .foot button`, (button) => button.click());
      await sees('Right', `${card} .outcome`);
    }
  }
  check(kinds.has('place') && kinds.has('pairs'), `something was shown on the chart of “${joined.title}”, and pairs were found`);

  // ---- the test
  const sound = home.courses.find((one) => one.slug === 'sound').id;
  await noor.go(`/learn/courses/${sound}`);
  await press('Begin the test');
  await sees('Strings and sound', '.test h1');
  for (let i = 0; i < 10; i++) {
    if (i === 7) wire.cut();
    kinds.add(await answer(noor, 'form.question', i !== 4));
    if (i === 7) {
      await sees('No connection', 'footer [role=status]');
      await wire.plug();
    }
    await sees('Kept', 'footer [role=status]');
    if (i === 7) check(true, 'an answer that was given without a network is sent later');
    if (i === 5) {
      // The battery is empty. On the next device everything is still there.
      await page.reload();
      await until('the answers that were kept', () => document.querySelectorAll('.go .done').length === 6);
      check(true, 'a test goes on where it was, with every answer that was given');
      await press('Question 6', '.go button');
    }
    if (i < 9) await press('Next');
  }
  await noor.picture('learn-test');
  await press('Hand it in');
  await sees('You have passed', '.result');
  const score = Number((await text('.score b')).trim());
  check(
    score >= 85 && score < 100 && (await count('.card.wrong, .card.part')) === 1,
    `${score} of 100 points, and one answer is explained`,
  );
  check(kinds.size === 7, `questions of all seven kinds were answered: ${[...kinds].join(', ')}`);

  // ---- the certificate
  await press('Get your certificate');
  await sees('Noor Rahman', '.paper');
  check(new RegExp(`${score}\\s+of 100 points`).test(await text('.paper')), 'the certificate has her name and her points');
  await noor.picture('learn-certificate');
  const link = await page.$eval('a[href^="/check#"]', (one) => one.getAttribute('href'));
  const other = await look('somebody', link, { width: 1100, height: 860 });
  await other.sees('This is genuine', 'h1');
  await other.sees('it has not been taken back');
  await other.type('Name', 'Noor Rahmann');
  await other.sees('Now it is worth nothing', 'h1');
  await other.press('As it was');
  await other.sees('This is genuine', 'h1');
  check(true, 'one letter more, and it is worth nothing');

  const office = await door('office', { name: 'office', key: noor.school });
  const { certificates } = await office.ask('GET', '/api/office/certificates');
  const number = (await text('.paper .low p')).match(/[2-9A-Z]{4}-[2-9A-Z]{4}/)[0];
  check(
    certificates.some((one) => one.number === number),
    'the office has it in its book',
  );
  const back = await office.ask('POST', `/api/office/certificates/${number}/back`, {
    why: 'The test was taken by somebody else',
  });
  check(back.status < 300, 'the office takes it back');
  await other.page.reload();
  await other.sees('The school has taken it back', 'h1');
  await other.sees('taken by somebody else', '.says');
  await gone('nothing', 'h1');
}
