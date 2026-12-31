// The office on an ordinary day: a clash in the timetable, two new learners, a lost slip, a class that is pulled to another
// time, and a certificate that has to come back.
import { readFile, readdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

export default async function ({ check, door, look, sleep }) {
  const office = await door('office', { name: 'office', width: 1440, height: 900 });
  const { page, school: key } = office;

  // ---- what needs somebody
  await office.sees('would have to be in two classes', '.todo');
  await office.picture('office-today');
  await office.press('Move “Bring your own dough”');
  await office.sees('learners have “', 'dialog .against');
  await office.press('', 'dialog .free button');
  await office.sees('Nobody has another class then.', 'dialog');
  await office.press('Move it', 'dialog button.btn:not(.light)');
  await office.sees('No two classes are in each other', '.needs');
  check((await office.count('dialog')) === 0, 'a clash is found on the first page, and moved to the next free time');

  // ---- new people
  await office.go('/office/people');
  const { people: before } = await office.ask('GET', '/api/office/people');
  await office.press('Add people');
  await office.type('Names, one in every line', 'Amina Yusuf\nBilal Al Sheikh\nBilal Sheikh');
  await office.press('Bread', 'dialog label');
  await office.press('Make 3 accounts');
  await office.sees('3 slips to hand out', 'dialog');
  const slips = await page.$$eval('dialog .slip', (all) =>
    all.map((one) => {
      const [login, password] = [...one.querySelectorAll('dd')].map((each) => each.innerText);
      return { name: one.querySelector('b').innerText, login, password };
    }),
  );
  check(
    new Set(slips.map((slip) => slip.login)).size === 3 && slips.every((slip) => /^\w{4}-\w{4}$/.test(slip.password)),
    `slips for ${slips.map((slip) => slip.login).join(', ')}`,
  );
  await office.picture('office-slips');
  // On paper there are only the slips, and all three are on one sheet.
  const pdf = Buffer.from(await page.pdf({ preferCSSPageSize: true }));
  check((pdf.toString('latin1').match(/\/Type\s*\/Page\b/g) ?? []).length === 1, 'the slips are printed on one sheet');
  await office.press('Close', 'dialog .foot button');
  await office.sees('you will not see these passwords again', 'dialog .foot');
  await office.press('Close anyway');
  await office.type('Name or ID', 'bilal');
  await office.until('nobody but the Bilals', () =>
    [...document.querySelectorAll('table.list tbody tr')].every((one) => one.innerText.startsWith('Bilal')),
  );

  // The square on a slip opens the right door of the right school, with the ID filled in.
  const [amina] = slips;
  const learner = await look('amina', `/learn/enter?id=${amina.login}&school=${key}`, { width: 390, height: 844 });
  await learner.type('Password', amina.password);
  await learner.press('Come in');
  await learner.type('The password that you have now', amina.password);
  await learner.type('A new one', 'four green pears');
  await learner.press('Save it');
  await learner.sees('Bread');
  const { people } = await office.ask('GET', '/api/office/people');
  const row = people.find((one) => one.login === amina.login);
  check(
    row && !row.fresh && row.seen && people.length === before.length + 3,
    `${amina.name} is in, with a password that the office does not know`,
  );

  // ---- somebody has forgotten a password
  await office.type('Name or ID', amina.login);
  await office.until('nobody but her', () => document.querySelectorAll('table.list tbody tr').length === 1);
  await office.key('ArrowDown');
  await office.key('Enter');
  await office.press('New password', 'dialog button');
  await office.press('Make a new one', 'dialog button');
  await office.sees('The old password is dead', 'dialog');
  check((await learner.ask('GET', '/api/learn/me')).status === 401, 'the old password is dead on every device at once');
  await office.press('Close', 'dialog .head button');
  check(await page.evaluate(() => document.activeElement?.innerText.includes('Amina')), 'the keyboard is back where it was');

  // ---- the timetable
  await office.go('/office/week');
  await office.press('The week after');
  await office.until('the classes', () => document.querySelectorAll('.block.planned').length > 3);
  const block = await page.evaluateHandle(() => [...document.querySelectorAll('.block.planned')][0]);
  const name = await block.evaluate((one) => one.querySelector('b').innerText);
  const box = await block.boundingBox();
  const time = () =>
    page.evaluate(
      (name) =>
        [...document.querySelectorAll('.block.planned')]
          .find((one) => one.querySelector('b').innerText === name)
          ?.getAttribute('aria-label'),
      name,
    );
  const planned = await time();
  await page.mouse.move(box.x + box.width / 2, box.y + 12);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2, box.y - 60, { steps: 6 });
  await page.mouse.move(box.x + box.width / 2, box.y - 140, { steps: 6 });
  await office.sees('Nobody is kept away.', '.block.held');
  await office.picture('office-pull');
  await page.mouse.up();
  await office.sees(`“${name}”`, '.note');
  const moved = await time();
  await office.press('Undo', '.note button');
  await office.sees('The class is back where it was.', '.note');
  await sleep(200);
  check(moved !== planned && (await time()) === planned, `“${name}” is pulled to another time, and back`);
  await office.press('Plan a class', '.top button');
  await office.sees('Lesson', 'dialog');
  await page.select('dialog select', await page.$eval('dialog select option:last-child', (one) => one.value));
  const title = await page.$eval('dialog input[type=text]', (one) => one.value);
  await office.press('Plan it');
  await office
    .until(
      'the new class',
      (title) => [...document.querySelectorAll('.block.planned b')].some((one) => one.innerText === title),
      title,
    )
    .catch(() => {});
  const { classes } = await office.ask(
    'GET',
    `/api/office/timetable?from=${Math.floor(Date.now() / 1000) - 3600}&to=${Math.floor(Date.now() / 1000) + 7200}`,
  );
  check(
    classes.some((one) => one.title === title && one.lesson),
    `a new class about “${title}” is in the timetable`,
  );

  // ---- a certificate comes back
  await office.go('/office/certificates');
  const good = await page.$$eval('table.list tbody tr:not(.back) a.name', (all) => ({
    name: all[0].innerText,
    paper: all[0].getAttribute('href'),
  }));
  const guest = await look('guest', good.paper, { width: 1000, height: 900 });
  await guest.sees('This is genuine');
  await office.press('Take back', 'table.list button');
  await office.type('Why?', 'The name was spelled wrong.');
  await office.press('Take it back', 'dialog button');
  await office.sees('Taken back on', 'table.list');
  await guest.page.reload();
  await guest.sees('The name was spelled wrong.');
  check(
    (await guest.text('main')).includes('taken it back'),
    `the certificate of ${good.name} counts no more, and everybody can read why`,
  );
  await guest.picture('check-taken-back');

  // ---- a list for the spreadsheet
  const folder = await import('node:fs/promises').then(({ mkdtemp }) => mkdtemp(join(tmpdir(), 'sabbura-csv-')));
  const line = await page.createCDPSession();
  await line.send('Browser.setDownloadBehavior', {
    behavior: 'allow',
    downloadPath: folder,
    browserContextId: office.context.id,
  });
  await office.go('/office/people');
  await office.press('Save as CSV');
  let file;
  for (let i = 0; i < 100 && !(file = (await readdir(folder)).find((one) => one.endsWith('.csv'))); i++) await sleep(50);
  const lines = file ? (await readFile(join(folder, file), 'utf8')).trim().split('\r\n') : [];
  check(lines.length === people.length + 1 && lines[0].includes('Name'), `${file} has ${lines.length - 1} people in it`);
}
